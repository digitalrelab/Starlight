import { ArrowDown01Icon, ArrowDown02Icon, ArrowUp02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, cn, Icon, Menu } from "@starlight/ui";
import {
  OPPOSITE,
  type SortDirection,
  type SortField,
  sortFieldIds,
  sortFields,
  sortedBy,
  useSorting,
} from "./sorting.ts";

const DIRECTION_ICONS = { asc: ArrowUp02Icon, desc: ArrowDown02Icon } as const;

export const SortMenu = ({ projectId }: { readonly projectId: string }) => {
  const [sorting, setSorting] = useSorting(projectId);
  const field = sortFields[sorting.field];
  const directions: ReadonlyArray<SortDirection> = [field.first, OPPOSITE[field.first]];
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <Button
            aria-label={`Sort by ${field.label}, ${field.directions[sorting.direction]}`}
            className="text-subtle"
          />
        }
      >
        <Icon icon={DIRECTION_ICONS[sorting.direction]} />
        <span className="text-default">{field.label}</span>
        <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
      </Menu.Trigger>
      <Menu.Popup>
        <Menu.Group>
          <Menu.GroupLabel>Sort by</Menu.GroupLabel>
          <Menu.RadioGroup value={sorting.field} onValueChange={(next) => setSorting(sortedBy(next))}>
            {sortFieldIds.map((id) => (
              <Menu.RadioItem key={id} value={id} closeOnClick>
                {sortFields[id].label}
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Group>
        <Menu.Separator />
        <Menu.Group>
          <Menu.GroupLabel>Order</Menu.GroupLabel>
          <Menu.RadioGroup
            value={sorting.direction}
            onValueChange={(direction) => setSorting({ ...sorting, direction })}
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
      </Menu.Popup>
    </Menu.Root>
  );
};

interface SortHeaderProps {
  readonly projectId: string;
  readonly field: SortField;
  readonly align?: "end" | undefined;
}

export const SortHeader = ({ projectId, field, align }: SortHeaderProps) => {
  const [sorting, setSorting] = useSorting(projectId);
  const active = sorting.field === field;
  const direction = active ? sorting.direction : sortFields[field].first;
  return (
    <button
      type="button"
      onClick={() => setSorting({ field, direction: active ? OPPOSITE[direction] : direction })}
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
