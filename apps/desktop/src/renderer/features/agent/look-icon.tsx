import { Icon, type IconProps } from "@starlight/icons";
import { cn } from "@starlight/ui";

export interface Look {
  readonly icon: IconProps["icon"];
  readonly color?: string;
  readonly spins?: boolean;
}

interface Props extends Omit<IconProps, "icon" | "color"> {
  readonly look: Look;
}

export const LookIcon = ({ look: { icon, color = "text-subtlest", spins }, className, ...props }: Props) => (
  <Icon
    icon={icon}
    className={cn(color, spins && "animate-spin motion-reduce:animate-none", className)}
    {...props}
  />
);
