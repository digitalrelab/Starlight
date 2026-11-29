import type { EditedFile } from "@starlight/client";
import { formatNumber } from "#renderer/lib/format.ts";

export const LineCounts = ({ added, removed }: Pick<EditedFile, "added" | "removed">) => (
  <span className="flex shrink-0 gap-2 text-sm font-normal tabular-nums">
    {added > 0 ? <span className="text-success">+{formatNumber(added)}</span> : null}
    {removed > 0 ? <span className="text-danger">−{formatNumber(removed)}</span> : null}
  </span>
);
