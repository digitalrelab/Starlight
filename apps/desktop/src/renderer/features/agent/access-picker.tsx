import type { ChatAccess } from "@starlight/client";
import { Button, cn, Select } from "@starlight/ui";
import { ACCESS_LABELS, ACCESS_LEVELS } from "./access.ts";

interface Props {
  readonly value: ChatAccess;
  readonly onChange: (access: ChatAccess) => void;
}

export const AccessPicker = ({ value, onChange }: Props) => (
  <Select.Root value={value} onValueChange={onChange}>
    <Select.Trigger
      render={
        <Button
          type="button"
          aria-label={`Access: ${ACCESS_LABELS[value]}`}
          className={cn("shrink-0", value === "full" ? "text-warning" : "text-subtle")}
        />
      }
    >
      {ACCESS_LABELS[value]}
    </Select.Trigger>
    <Select.Popup>
      {ACCESS_LEVELS.map((level) => (
        <Select.Item key={level} value={level}>
          {ACCESS_LABELS[level]}
        </Select.Item>
      ))}
    </Select.Popup>
  </Select.Root>
);
