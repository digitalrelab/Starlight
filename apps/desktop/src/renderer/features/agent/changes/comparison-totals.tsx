import type { ReadyComparison } from "@starlight/client";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";

export const ComparisonTotals = ({ lines, partial }: Pick<ReadyComparison, "lines" | "partial">) => (
  <span className="flex shrink-0 items-center gap-1.5">
    {partial ? <span className="text-sm font-normal text-subtle">At least</span> : null}
    <LineCounts {...lines} />
  </span>
);
