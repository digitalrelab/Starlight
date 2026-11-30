import { SteeringIcon } from "@hugeicons-pro/core-stroke-rounded";
import { cn, Icon } from "@starlight/ui";

export const SteerStatus = ({ received }: { readonly received: boolean }) => (
  <p
    className={cn(
      "flex h-control-sm items-center gap-1 text-sm text-subtle",
      received &&
        "invisible absolute top-full right-0 mt-1 opacity-0 transition-[opacity,visibility] delay-3000 duration-500 motion-reduce:duration-0",
    )}
  >
    <Icon icon={SteeringIcon} size={14} />
    {received ? "Steered" : "Steering…"}
  </p>
);
