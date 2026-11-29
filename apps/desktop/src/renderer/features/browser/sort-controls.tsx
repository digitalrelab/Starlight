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
  type SortDirection,
  type SortField,
  sortFieldIds,
  sortFields,
  sortedBy,
} from "./sorting.ts";

const DIRECTION_ICONS = { asc: ArrowUp02Icon, desc: ArrowDown02Icon } as const;

const BEST_MATCH = "bestMatch";

const BEST_MATCH_LABEL = "Best match";

export const SortMenu = ({ sorting, ranks, sortBy }: SortControl) => {
  const field = sorting && sortFields[sorting.field];
  const directions: ReadonlyArray<SortDirection> = field ? [field.first, OPPOSITE[field.first]] : [];
  const label = field?.label ?? BEST_MATCH_LABEL;
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <Button
            aria-label={`Sort by ${[label, sorting && field?.directions[sorting.direction]].filter(Boolean).join(", ")}`}
            className="text-subtle"
          />
        }
      >
        <Icon icon={sorting ? DIRECTION_ICONS[sorting.direction] : SparklesIcon} />
        <span className="text-default">{label}</span>
        <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
      </Menu.Trigger>
      <Menu.Popup>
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
        {sorting && field ? (
          <>
            <Menu.Separator />
            <Menu.Group>
              <Menu.GroupLabel>Order</Menu.GroupLabel>
              <Menu.RadioGroup
                value={sorting.direction}
                onValueChange={(direction) => sortBy({ ...sorting, direction })}
              >
                {directions.map((direction) => (
                  <Menu.RadioItem
                    key={direction}
                    value={direction}
                    icon={DIRECTION_ICONS[direction]}
                    closeOnClick
                  >
                    {field.directions[direction]}
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Group>
          </>
        ) : null}
      </Menu.Popup>
    </Menu.Root>
  );
};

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
