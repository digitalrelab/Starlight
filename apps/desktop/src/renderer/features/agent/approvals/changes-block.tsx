import { cn } from "@starlight/ui";
import { well } from "#renderer/features/agent/well.ts";
import { revealLines } from "#renderer/lib/hidden-characters.ts";

const toneOf = (line: string) => {
  if (line.startsWith("+")) return "bg-success text-success";
  if (line.startsWith("-")) return "bg-danger text-danger";
  return "text-subtle";
};

export const ChangesBlock = ({ changes }: { readonly changes: string }) => (
  <pre className={cn(well, "py-1.5 font-mono wrap-anywhere whitespace-pre-wrap")}>
    {revealLines(changes)
      .split("\n")
      .map((line, index) => (
        <div key={index} className={cn("min-h-lh px-3", toneOf(line))}>
          {line}
        </div>
      ))}
  </pre>
);
