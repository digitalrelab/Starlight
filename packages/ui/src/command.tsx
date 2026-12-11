import { Autocomplete, Dialog as BaseDialog } from "@base-ui/react";
import { CheckIcon, Icon } from "@starlight/icons";
import { cn } from "cn";
import { createContext, type ReactNode, type Ref, use } from "react";
import { dialogOption, dialogRows, dialogRowsInset } from "./dialog.ts";
import { DialogFrame } from "./dialog-frame.tsx";
import { groupLabel } from "./group-label.ts";
import { ItemHint, ItemLeading, NO_MATCHES } from "./list.tsx";
import { rankMatches } from "./rank-matches.ts";
import { ScrollArea } from "./scroll-area.tsx";
import { matchesShortcut, type ShortcutBinding } from "./shortcuts.tsx";
import { useSteady } from "./steady.tsx";
import { useDwell } from "./use-dwell.ts";
import { useHasChanged } from "./use-has-changed.ts";
import { useHeld } from "./use-held.ts";

export interface CommandItem {
  readonly key: string;
  readonly label: string;
  readonly detail?: string | undefined;
  readonly notice?: ReactNode;
  readonly emphasized?: boolean;
  readonly dimmed?: boolean;
  readonly leading: ReactNode;
  readonly trailing?: ReactNode;
  readonly selected?: boolean;
  readonly staysOpen?: boolean;
  readonly prepare?: () => unknown;
  readonly run: () => unknown;
}

export interface CommandGroup {
  readonly label: string;
  readonly items: ReadonlyArray<CommandItem>;
}

const Close = createContext(() => {});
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
      <Close value={() => onOpenChange(false)}>
        <View view={view}>{children}</View>
      </Close>
    </DialogFrame>
  </BaseDialog.Root>
);

const Row = ({ item }: { readonly item: CommandItem }) => {
  const { label, detail, notice, emphasized, dimmed, leading, trailing, selected, staysOpen, run } = item;
  const close = use(Close);
  const hasHint = Boolean(notice || detail);
  return (
    <Autocomplete.Item
      value={item}
      onClick={() => {
        if (!staysOpen) close();
        run();
      }}
      className={dialogOption}
    >
      <ItemLeading>{leading}</ItemLeading>
      <span className={cn("min-w-0 truncate", emphasized && "font-semibold", dimmed && "text-subtle")}>
        {label}
      </span>
      {hasHint ? (
        <ItemHint>
          {notice ? <span className={cn(detail && "mr-3")}>{notice}</span> : null}
          {detail}
        </ItemHint>
      ) : null}
      {trailing || selected ? (
        <span className={cn("flex shrink-0 items-center gap-3", !hasHint && "ml-auto")}>
          {trailing}
          {selected ? (
            <Icon icon={CheckIcon} role="img" aria-label="Selected" className="text-subtle" />
          ) : null}
        </span>
      ) : null}
    </Autocomplete.Item>
  );
};

interface RootProps {
  readonly placeholder: string;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly groups: ReadonlyArray<CommandGroup>;
  readonly pending?: boolean;
  readonly inputRef?: Ref<HTMLInputElement> | undefined;
  readonly inputShortcut?: ShortcutBinding | undefined;
  readonly footer?: ReactNode;
}

const labelOf = (item: CommandItem) => item.label;

const prepare = (item: CommandItem) => void item.prepare?.();

const isEmpty = (groups: ReadonlyArray<CommandGroup>) => groups.every(({ items }) => items.length === 0);

const Root = ({
  placeholder,
  query,
  onQueryChange,
  groups,
  pending = false,
  inputRef,
  inputShortcut,
  footer,
}: RootProps) => (
  <>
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
      onItemHighlighted={useDwell(prepare)}
    >
      <Autocomplete.Input
        ref={inputRef}
        onKeyDown={(event) => {
          if (!inputShortcut?.run || !matchesShortcut(inputShortcut.shortcut, event.nativeEvent)) return;
          event.preventDefault();
          inputShortcut.run();
        }}
        autoFocus={use(ViewChanged)}
        aria-label={placeholder}
        placeholder={placeholder}
        className="h-14 shrink-0 bg-transparent px-dialog text-lg outline-none placeholder:text-subtlest"
      />
      <Autocomplete.Empty className="px-dialog pb-4 text-subtlest empty:hidden">
        {useHeld(isEmpty(groups), pending) ? NO_MATCHES : null}
      </Autocomplete.Empty>
      <ScrollArea className="max-h-[min(30rem,60vh)]">
        <Autocomplete.List className={cn(dialogRows, "empty:hidden")}>
          {(group: CommandGroup) => (
            <Autocomplete.Group key={group.label} items={group.items} className="flex flex-col gap-0.5">
              {group.label ? (
                <Autocomplete.GroupLabel className={cn("flex h-8 items-center px-dialog-row", groupLabel)}>
                  {group.label}
                </Autocomplete.GroupLabel>
              ) : null}
              <Autocomplete.Collection>
                {(item: CommandItem) => <Row key={item.key} item={item} />}
              </Autocomplete.Collection>
            </Autocomplete.Group>
          )}
        </Autocomplete.List>
      </ScrollArea>
    </Autocomplete.Root>
    {footer ? (
      <div
        className={cn(
          "flex h-11 shrink-0 items-center justify-between gap-3 border-t border-default",
          dialogRowsInset,
        )}
      >
        {footer}
      </div>
    ) : null}
  </>
);

const rank = (items: ReadonlyArray<CommandItem>, query: string) =>
  rankMatches(items, query, { keys: ["label", "detail"], matchAt: "wordStart" });

export const Command = { Dialog, Root, rank };
