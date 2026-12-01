import {
  Delete02Icon,
  GeometricShapes02Icon,
  Search01Icon,
  SmileIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import { cn } from "cn";
import { EmojiPicker } from "frimousse";
import { type ComponentProps, type ReactElement, type ReactNode, useState } from "react";
import {
  AVATAR_COLORS,
  AVATAR_ICON_NAMES,
  type AvatarColor,
  AvatarIcon,
  type AvatarSymbol,
  avatarFill,
} from "./avatar.tsx";
import { resolveEmojiData } from "./emoji-data.ts";
import { groupLabel } from "./group-label.ts";
import { Icon } from "./icon.tsx";
import { IconButton } from "./icon-button.tsx";
import { ListTooltip } from "./list-tooltip.tsx";
import { Popover, PopoverContent, type PopoverContentProps, PopoverTrigger } from "./popover.tsx";
import { useHasChanged } from "./use-has-changed.ts";
import { searchField } from "./search-field.ts";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control.tsx";

export interface AvatarValue {
  readonly symbol: AvatarSymbol | null;
  readonly color: AvatarColor | null;
}

type Kind = "emoji" | "icons";

const COLUMNS = 8;

const cell =
  "grid aspect-square place-items-center rounded-md outline-none hover:bg-neutral-subtle-hovered focus-visible:bg-neutral-subtle-hovered data-[active]:bg-neutral-subtle-hovered";

const notice = "absolute inset-0 grid place-items-center text-subtle";

interface HeaderProps {
  readonly kind: Kind;
  readonly onKindChange: (kind: Kind) => void;
  readonly search: ReactElement;
}

const Header = ({ kind, onKindChange, search }: HeaderProps) => (
  <div className="flex items-center gap-2 border-b border-default py-1.5 pr-1.5 pl-3">
    <label className="flex min-w-0 flex-1 items-center gap-2 text-subtlest">
      <Icon icon={Search01Icon} size={14} />
      {search}
    </label>
    <SegmentedControl value={kind} onValueChange={onKindChange} aria-label="Kind">
      <SegmentedControlItem value="emoji" icon={SmileIcon} label="Emoji" />
      <SegmentedControlItem value="icons" icon={GeometricShapes02Icon} label="Icons" />
    </SegmentedControl>
  </div>
);

const searchProps = (query: string, onQueryChange: (query: string) => void, autoFocus: boolean) =>
  ({
    autoFocus,
    value: query,
    placeholder: "Search…",
    "aria-label": "Search",
    onChange: (event) => onQueryChange(event.currentTarget.value),
    className: searchField,
  }) satisfies ComponentProps<"input">;

const EmojiList = () => (
  <EmojiPicker.Viewport className="relative h-72 px-1.5 outline-none">
    <EmojiPicker.Loading className={notice}>Loading…</EmojiPicker.Loading>
    <EmojiPicker.Empty className={notice}>No emoji found</EmojiPicker.Empty>
    <EmojiPicker.List
      className="select-none"
      components={{
        CategoryHeader: ({ category, ...props }) => (
          <div {...props} className={cn("bg-surface-overlay px-1.5 pt-2 pb-1", groupLabel)}>
            {category.label}
          </div>
        ),
        Emoji: ({ emoji, ...props }) => (
          <button {...props} className={cn(cell, "shrink-0 basis-1/8 text-xl")}>
            {emoji.emoji}
          </button>
        ),
      }}
    />
  </EmojiPicker.Viewport>
);

const IconGrid = ({
  names,
  onPick,
}: {
  readonly names: ReadonlyArray<string>;
  readonly onPick: (name: string) => void;
}) =>
  names.length === 0 ? (
    <div className="relative h-72">
      <span className={notice}>No icon found</span>
    </div>
  ) : (
    <ListTooltip className="grid h-72 auto-rows-min grid-cols-8 overflow-y-auto p-1.5 text-subtle">
      {names.map((name) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          data-tooltip={name}
          onClick={() => onPick(name)}
          className={cn(cell, "hover:text-default")}
        >
          <AvatarIcon name={name} size={18} />
        </button>
      ))}
    </ListTooltip>
  );

interface ColorsProps {
  readonly value: AvatarColor | null;
  readonly onChange: (color: AvatarColor | null) => void;
  readonly onRemove: (() => void) | undefined;
}

const Colors = ({ value, onChange, onRemove }: ColorsProps) => (
  <div className="flex items-center gap-1.5 border-t border-default py-1.5 pr-1.5 pl-3">
    <button
      type="button"
      aria-pressed={value === null}
      onClick={() => onChange(null)}
      className="h-6 rounded-md px-1.5 text-sm text-subtle focus-ring hover:bg-neutral-subtle-hovered aria-pressed:bg-selected aria-pressed:text-selected"
    >
      Auto
    </button>
    {AVATAR_COLORS.map((color) => (
      <button
        key={color}
        type="button"
        aria-label={color}
        aria-pressed={value === color}
        onClick={() => onChange(color)}
        style={{ backgroundColor: avatarFill(color) }}
        className="size-4 rounded-full outline-offset-2 focus-ring aria-pressed:outline-2 aria-pressed:outline-(--border-color-selected) aria-pressed:outline-solid"
      />
    ))}
    {onRemove ? (
      <IconButton icon={Delete02Icon} label="Remove icon" size="sm" onClick={onRemove} className="ml-auto" />
    ) : null}
  </div>
);

interface PanelProps {
  readonly value: AvatarValue;
  readonly onChange: (value: AvatarValue) => void;
  readonly onPicked: () => void;
}

const Panel = ({ value, onChange, onPicked }: PanelProps) => {
  const [kind, setKind] = useState<Kind>(value.symbol?._tag === "Icon" ? "icons" : "emoji");
  const [query, setQuery] = useState("");
  const pick = (symbol: AvatarSymbol | null) => {
    onChange({ ...value, symbol });
    onPicked();
  };
  const search = searchProps(query, setQuery, useHasChanged(kind));
  const names = AVATAR_ICON_NAMES.filter((name) => name.includes(query.trim().toLowerCase()));

  return (
    <EmojiPicker.Root
      resolveEmojiData={resolveEmojiData}
      columns={COLUMNS}
      onEmojiSelect={({ emoji }) => pick({ _tag: "Emoji", emoji })}
    >
      <Header
        kind={kind}
        onKindChange={setKind}
        search={
          kind === "emoji" ? (
            <EmojiPicker.Search {...search} />
          ) : (
            <input
              {...search}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                const [first] = names;
                if (event.key === "Enter" && first) pick({ _tag: "Icon", name: first });
              }}
            />
          )
        }
      />
      {kind === "emoji" ? (
        <EmojiList />
      ) : (
        <IconGrid names={names} onPick={(name) => pick({ _tag: "Icon", name })} />
      )}
      <Colors
        value={value.color}
        onChange={(color) => onChange({ ...value, color })}
        onRemove={value.symbol ? () => pick(null) : undefined}
      />
    </EmojiPicker.Root>
  );
};

export interface AvatarPickerProps extends Pick<PopoverContentProps, "align"> {
  readonly label: string;
  readonly value: AvatarValue;
  readonly onChange: (value: AvatarValue) => void;
  readonly children: ReactNode;
}

export const AvatarPicker = ({ label, value, onChange, align = "end", children }: AvatarPickerProps) => {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label={label} className="flex rounded-lg focus-ring hover:opacity-80">
        {children}
      </PopoverTrigger>
      <PopoverContent align={align} aria-label={label} className="w-84 p-0">
        <Panel value={value} onChange={onChange} onPicked={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
};
