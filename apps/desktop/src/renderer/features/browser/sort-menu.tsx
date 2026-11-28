import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Icon, Menu } from "@starlight/ui";
import {
  DIRECTION_ICONS,
  OPPOSITE,
  type SortDirection,
  sortFieldIds,
  sortFields,
  sortedBy,
  useSorting,
} from "./sorting.ts";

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
