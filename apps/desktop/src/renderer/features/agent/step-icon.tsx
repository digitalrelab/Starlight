import { Alert02Icon, Brain03Icon, HelpCircleIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Icon, type IconProps } from "@starlight/ui";

const ICON_SIZE = 14;

export interface StepLook {
  readonly icon: IconProps["icon"];
  readonly color?: string;
}

export const THINKING: StepLook = { icon: Brain03Icon };
export const WAITING: StepLook = { icon: HelpCircleIcon, color: "text-warning" };
export const FAILED: StepLook = { icon: Alert02Icon, color: "text-danger" };

export const StepIcon = ({ look: { icon, color = "text-subtlest" } }: { readonly look: StepLook }) => (
  <span className="flex h-lh shrink-0 items-center">
    <Icon icon={icon} size={ICON_SIZE} className={color} />
  </span>
);
