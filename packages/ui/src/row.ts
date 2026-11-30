import { cn } from "cn";

export const rowStyle = (detailed = false) =>
  cn("flex items-center gap-2 rounded-md px-2 text-base", detailed ? "h-12" : "h-8");
