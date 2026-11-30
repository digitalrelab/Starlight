import { SteeringIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Icon } from "@starlight/ui";

export const SteerStatus = ({ received }: { readonly received: boolean }) => (
  <p className="flex h-control-sm items-center gap-1 text-sm text-subtle">
    <Icon icon={SteeringIcon} size={14} />
    {received ? "Steered" : "Steering…"}
  </p>
);
