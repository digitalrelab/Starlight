import { Input as BaseInput } from "@base-ui/react";
import { cn } from "cn";
import type { ComponentProps } from "react";

export interface InputProps extends Omit<ComponentProps<typeof BaseInput>, "className"> {
  readonly className?: string;
}

export const Input = ({ className, ...props }: InputProps) => (
  <BaseInput
    className={cn(
      "h-control w-full min-w-0 rounded-md border border-input bg-surface-control px-2 text-base focus-ring placeholder:text-subtlest",
      className,
    )}
    {...props}
  />
);
