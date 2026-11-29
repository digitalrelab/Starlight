import { Input as BaseInput } from "@base-ui/react";
import type { ComponentProps } from "react";

export type InputProps = Omit<ComponentProps<typeof BaseInput>, "className">;

export const Input = (props: InputProps) => (
  <BaseInput
    className="h-control w-full min-w-0 rounded-md border border-input bg-surface-control px-2 text-base focus-ring placeholder:text-subtlest"
    {...props}
  />
);
