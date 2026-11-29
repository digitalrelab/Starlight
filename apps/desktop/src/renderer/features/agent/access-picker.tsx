import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatAccess } from "@starlight/client";
import { cn, Icon, Menu, pickerTrigger } from "@starlight/ui";
import { ACCESS_LABELS, ACCESS_LEVELS } from "./access.ts";

interface Props {
  readonly value: ChatAccess;
  readonly onChange: (access: ChatAccess) => void;
}

export const AccessPicker = ({ value, onChange }: Props) => (
  <Menu.Root>
    <Menu.Trigger
      type="button"
      aria-label={`Access: ${ACCESS_LABELS[value]}`}
      className={cn(pickerTrigger, "shrink-0", value === "full" && "text-warning")}
    >
      {ACCESS_LABELS[value]}
      <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
    </Menu.Trigger>
    <Menu.Popup>
      <Menu.RadioGroup value={value} onValueChange={onChange}>
        {ACCESS_LEVELS.map((level) => (
          <Menu.RadioItem key={level} value={level} closeOnClick>
            {ACCESS_LABELS[level]}
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
    </Menu.Popup>
  </Menu.Root>
);
