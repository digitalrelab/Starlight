import { cn } from "cn";
import type { ComponentProps } from "react";
import { IconButton, type IconButtonProps } from "./icon-button.tsx";

const Root = ({ className, ...props }: ComponentProps<"div">) => (
  <div role="group" className={cn("-ml-1 flex h-control-sm gap-1", className)} {...props} />
);

const Button = (props: Omit<IconButtonProps, "size" | "className">) => (
  <IconButton {...props} size="sm" className="transition-colors highlighted:bg-transparent" />
);

export const ActionBar = { Root, Button };
