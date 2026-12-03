import { Input as BaseInput } from "@base-ui/react";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

const looks = {
  outlined: "border border-input bg-surface-control",
  filled: "bg-neutral",
} as const;

const sizes = {
  md: "h-control px-2",
  lg: "h-control-lg px-3",
} as const;

export interface InputProps extends Omit<ComponentProps<typeof BaseInput>, "className" | "size"> {
  readonly look?: keyof typeof looks;
  readonly size?: keyof typeof sizes;
  readonly end?: ReactNode;
}

export const Input = ({ look = "outlined", size = "md", end, ...props }: InputProps) => {
  const input = (
    <BaseInput
      className={cn(
        "w-full min-w-0 rounded-md text-base focus-ring placeholder:text-subtlest",
        looks[look],
        sizes[size],
        end && "pr-10",
      )}
      {...props}
    />
  );
  return end ? (
    <div className="relative flex items-center">
      {input}
      <div className="absolute right-1 flex">{end}</div>
    </div>
  ) : (
    input
  );
};
