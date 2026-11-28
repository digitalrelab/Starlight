import { Button as BaseButton } from "@base-ui/react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

const intents = {
  ghost: "text-default highlighted:bg-neutral-subtle-hovered",
  secondary:
    "border border-input bg-surface-control text-default shadow-xs highlighted:wash-neutral-subtle-hovered",
} as const;

export interface ButtonProps extends Omit<ComponentProps<typeof BaseButton>, "className"> {
  readonly intent?: keyof typeof intents;
  readonly className?: string;
}

export const Button = ({ intent = "ghost", className, ...props }: ButtonProps) => (
  <BaseButton
    className={cn(
      "inline-flex h-control items-center gap-1.5 rounded-md px-2.5 text-base select-none",
      "transition-colors focus-ring data-[disabled]:opacity-50",
      intents[intent],
      className,
    )}
    {...props}
  />
);

export const ActionProgress = ({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) => (
  <p className={cn("flex h-control items-center px-2.5 text-subtle tabular-nums", className)}>{children}</p>
);
