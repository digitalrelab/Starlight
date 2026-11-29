import {
  ArrowDown01Icon,
  ArrowDown02Icon,
  ArrowUp02Icon,
  SparklesIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import { Button, cn, Icon, Menu } from "@starlight/ui";
import {
  OPPOSITE,
  type SortControl,
  type SortField,
  type Sorting,
  sortFieldIds,
  sortFields,
  sortedBy,
} from "./sorting.ts";

const DIRECTION_ICONS = { asc: ArrowUp02Icon, desc: ArrowDown02Icon } as const;

const BEST_MATCH = "bestMatch";

const BEST_MATCH_LABEL = "Best match";

interface SortOrderProps extends Pick<SortControl, "sortBy"> {
  readonly sorting: Sorting;
}

const SortOrder = ({ sorting, sortBy }: SortOrderProps) => {
  const { first, directions } = sortFields[sorting.field];
  return (
    <Menu.Group>
      <Menu.GroupLabel>Order</Menu.GroupLabel>
      <Menu.RadioGroup
        value={sorting.direction}
        onValueChange={(direction) => sortBy({ ...sorting, direction })}
      >
        {[first, OPPOSITE[first]].map((direction) => (
          <Menu.RadioItem key={direction} value={direction} icon={DIRECTION_ICONS[direction]} closeOnClick>
            {directions[direction]}
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
    </Menu.Group>
  );
};

const describe = ({ field, direction }: Sorting) =>
  `${sortFields[field].label}, ${sortFields[field].directions[direction]}`;

export const SortMenu = ({ sorting, ranks, sortBy }: SortControl) => (
  <Menu.Root>
    <Menu.Trigger
      render={
        <Button
          aria-label={`Sort by ${sorting ? describe(sorting) : BEST_MATCH_LABEL}`}
          className="text-subtle"
        />
      }
    >
      <Icon icon={sorting ? DIRECTION_ICONS[sorting.direction] : SparklesIcon} />
      <span className="text-default">{sorting ? sortFields[sorting.field].label : BEST_MATCH_LABEL}</span>
      <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
    </Menu.Trigger>
    <Menu.Popup align="end">
      <Menu.Group>
        <Menu.GroupLabel>Sort by</Menu.GroupLabel>
        <Menu.RadioGroup<SortField | typeof BEST_MATCH>
          value={sorting?.field ?? BEST_MATCH}
          onValueChange={(next) => sortBy(next === BEST_MATCH ? null : sortedBy(next))}
        >
          {ranks ? (
            <Menu.RadioItem value={BEST_MATCH} closeOnClick>
              {BEST_MATCH_LABEL}
            </Menu.RadioItem>
          ) : null}
          {sortFieldIds.map((id) => (
            <Menu.RadioItem key={id} value={id} closeOnClick>
              {sortFields[id].label}
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      </Menu.Group>
      {sorting ? (
        <>
          <Menu.Separator />
          <SortOrder sorting={sorting} sortBy={sortBy} />
        </>
      ) : null}
    </Menu.Popup>
  </Menu.Root>
);

interface SortHeaderProps {
  readonly sort: SortControl;
  readonly field: SortField;
  readonly align?: "end" | undefined;
}

export const SortHeader = ({ sort: { sorting, sortBy }, field, align }: SortHeaderProps) => {
  const active = sorting?.field === field;
  const direction = active ? sorting.direction : sortFields[field].first;
  return (
    <button
      type="button"
      onClick={() => sortBy({ field, direction: active ? OPPOSITE[direction] : direction })}
      className={cn(
        "group/sort -mx-1.5 flex h-6 min-w-0 items-center gap-1 rounded-md px-1.5 text-left focus-ring hover:bg-neutral-subtle-hovered hover:text-default",
        align === "end" && "flex-row-reverse",
        active && "text-default",
      )}
    >
      <span className="truncate">{sortFields[field].label}</span>
      <Icon
        icon={DIRECTION_ICONS[direction]}
        size={12}
        className={cn(!active && "text-subtlest opacity-0 group-hover/sort:opacity-100")}
      />
    </button>
  );
};
