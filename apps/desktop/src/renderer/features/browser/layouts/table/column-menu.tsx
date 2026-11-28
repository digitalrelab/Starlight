import { ColumnInsertIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, Menu } from "@starlight/ui";
import { columnDefinitions, optionalColumns, toggleColumn, useHiddenColumns } from "./columns.tsx";

export const ColumnMenu = () => {
  const hidden = useHiddenColumns();
  return (
    <Menu.Root>
      <Menu.Trigger render={<IconButton size="sm" icon={ColumnInsertIcon} label="Columns" />} />
      <Menu.Popup>
        <Menu.Group>
          <Menu.GroupLabel>Columns</Menu.GroupLabel>
          {optionalColumns.map((key) => (
            <Menu.CheckboxItem
              key={key}
              checked={!hidden.includes(key)}
              onCheckedChange={() => toggleColumn(key)}
              closeOnClick={false}
            >
              {columnDefinitions[key].label}
            </Menu.CheckboxItem>
          ))}
        </Menu.Group>
      </Menu.Popup>
    </Menu.Root>
  );
};
