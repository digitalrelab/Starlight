import { Input as BaseInput } from "@base-ui/react";
import { cn } from "cn";
import type { ComponentProps } from "react";

const looks = {
  outlined: "border border-input bg-surface-control",
  filled: "bg-neutral",
} as const;

export interface InputProps extends Omit<ComponentProps<typeof BaseInput>, "className"> {
  readonly look?: keyof typeof looks;
}

export const Input = ({ look = "outlined", ...props }: InputProps) => (
  <BaseInput
    className={cn(
      "h-control w-full min-w-0 rounded-md px-2 text-base focus-ring placeholder:text-subtlest",
      looks[look],
    )}
    {...props}
  />
);
