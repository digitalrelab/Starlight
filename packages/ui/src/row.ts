import { cn } from "cn";

export const rowStyle = (detailed: boolean) =>
  cn("flex gap-2 rounded-md px-2 text-base", detailed ? "h-12" : "h-8");
