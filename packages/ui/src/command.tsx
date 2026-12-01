import { Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Autocomplete, Dialog as BaseDialog } from "@base-ui/react";
import { cn } from "cn";
import { matchSorter, rankings } from "match-sorter";
import { createContext, type ReactNode, use } from "react";
import { dialogOption, dialogRows } from "./dialog.ts";
import { DialogFrame } from "./dialog-frame.tsx";
import { groupLabel } from "./group-label.ts";
import { Icon } from "./icon.tsx";
import { ItemHint, ItemLeading } from "./list.tsx";
import { ScrollArea } from "./scroll-area.tsx";
import { useSteady } from "./steady.tsx";
import { useHasChanged } from "./use-has-changed.ts";

export interface CommandItem {
  readonly key: string;
  readonly label: string;
  readonly detail?: string | undefined;
  readonly notice?: ReactNode;
  readonly emphasized?: boolean;
  readonly leading: ReactNode;
  readonly selected?: boolean;
  readonly run: () => unknown;
}

export interface CommandGroup {
  readonly label: string;
  readonly items: ReadonlyArray<CommandItem>;
}

const ViewChanged = createContext(false);

interface ViewProps {
  readonly view?: string | undefined;
  readonly children: ReactNode;
}

const View = ({ view, children }: ViewProps) => (
  <ViewChanged value={useHasChanged(view)}>{children}</ViewChanged>
);

interface DialogProps extends ViewProps {
  readonly label: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

const Dialog = ({ label, view, open, onOpenChange, children }: DialogProps) => (
  <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
    <DialogFrame open={open} aria-label={label} className="w-160">
      <View view={view}>{children}</View>
    </DialogFrame>
  </BaseDialog.Root>
);

interface RootProps {
  readonly placeholder: string;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly groups: ReadonlyArray<CommandGroup>;
  readonly onActivate: (item: CommandItem) => void;
}

const labelOf = (item: CommandItem) => item.label;

const Root = ({ placeholder, query, onQueryChange, groups, onActivate }: RootProps) => (
  <Autocomplete.Root
    inline
    open
    items={useSteady(groups)}
    filter={null}
    autoHighlight="always"
    keepHighlight
    value={query}
    onValueChange={(value, { reason }) => {
      if (reason !== "item-press") onQueryChange(value);
    }}
    itemToStringValue={labelOf}
  >
    <Autocomplete.Input
      autoFocus={use(ViewChanged)}
      aria-label={placeholder}
      placeholder={placeholder}
      className="h-14 shrink-0 bg-transparent px-dialog text-lg outline-none placeholder:text-subtlest"
    />
    <Autocomplete.Empty className="px-dialog pb-4 text-subtlest empty:hidden">No results</Autocomplete.Empty>
    <ScrollArea className="max-h-[min(30rem,60vh)]">
      <Autocomplete.List className={cn(dialogRows, "empty:hidden")}>
        {(group: CommandGroup) => (
          <Autocomplete.Group key={group.label} items={group.items} className="flex flex-col gap-0.5">
            <Autocomplete.GroupLabel className={cn("flex h-8 items-center px-dialog-row", groupLabel)}>
              {group.label}
            </Autocomplete.GroupLabel>
            <Autocomplete.Collection>
              {(item: CommandItem) => (
                <Autocomplete.Item
                  key={item.key}
                  value={item}
                  onClick={() => onActivate(item)}
                  className={dialogOption}
                >
                  <ItemLeading>{item.leading}</ItemLeading>
                  <span className={cn("min-w-0 truncate", item.emphasized && "font-semibold")}>
                    {item.label}
                  </span>
                  {item.notice || item.detail ? (
                    <ItemHint>
                      {item.notice ? <span className="mr-3">{item.notice}</span> : null}
                      {item.detail}
                    </ItemHint>
                  ) : null}
                  {item.selected ? (
                    <Icon
                      icon={Tick02Icon}
                      role="img"
                      aria-label="Selected"
                      className={cn("text-subtle", !item.notice && !item.detail && "ml-auto")}
                    />
                  ) : null}
                </Autocomplete.Item>
              )}
            </Autocomplete.Collection>
          </Autocomplete.Group>
        )}
      </Autocomplete.List>
    </ScrollArea>
  </Autocomplete.Root>
);

const rank = (items: ReadonlyArray<CommandItem>, query: string): ReadonlyArray<CommandItem> =>
  query === ""
    ? items
    : matchSorter(items, query, {
        keys: ["label", "detail"],
        threshold: rankings.WORD_STARTS_WITH,
        baseSort: () => 0,
      });

export const Command = { Dialog, Root, rank };
