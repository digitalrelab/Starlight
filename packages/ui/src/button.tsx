import { Button as BaseButton } from "@base-ui/react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

const intents = {
  primary: "bg-selected-bold font-medium text-inverse shadow-xs highlighted:brightness-110",
  ghost: "text-default highlighted:bg-neutral-subtle-hovered",
  secondary:
    "border border-input bg-surface-control text-default shadow-xs highlighted:wash-neutral-subtle-hovered",
  success: "bg-success-button font-medium text-success-button highlighted:bg-success-button-hovered",
} as const;

type Intent = keyof typeof intents;

export const buttonStyle = (intent: Intent, className?: string) =>
  cn(
    "inline-flex h-control items-center gap-1.5 rounded-md px-2.5 text-base select-none",
    "transition-colors focus-ring data-[disabled]:opacity-50",
    intents[intent],
    className,
  );

export interface ButtonProps extends Omit<ComponentProps<typeof BaseButton>, "className"> {
  readonly intent?: Intent;
  readonly className?: string;
}

export const Button = ({ intent = "ghost", className, ...props }: ButtonProps) => (
  <BaseButton className={buttonStyle(intent, className)} {...props} />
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
