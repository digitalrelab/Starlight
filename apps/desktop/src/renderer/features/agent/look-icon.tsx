import { cn, Icon, type IconProps } from "@starlight/ui";
import type { StepLook } from "./step-line.tsx";

interface Props extends Omit<IconProps, "icon" | "color"> {
  readonly look: StepLook;
}

export const LookIcon = ({ look: { icon, color = "text-subtlest", spins }, className, ...props }: Props) => (
  <Icon
    icon={icon}
    className={cn(color, spins && "animate-spin motion-reduce:animate-none", className)}
    {...props}
  />
);
