import { FileDiffIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { EntryRef } from "@starlight/client";
import { cn, Icon, rowStyle, Tooltip } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { openedLink } from "#renderer/features/navigation/opened-item.ts";
import { ComparisonTotals } from "./comparison-totals.tsx";
import { useComparison } from "./use-comparison.ts";

interface Props {
  readonly workingProjectId: string;
  readonly directory: EntryRef;
}

export const ChangesRow = ({ workingProjectId, directory }: Props) => {
  const comparison = useComparison(workingProjectId, directory);
  if (!comparison) return null;
  if (comparison._tag === "Failed") {
    return (
      <Tooltip label={comparison.message} side="left">
        <div aria-description={comparison.message} className={cn(rowStyle(), "text-subtle")}>
          <Icon icon={FileDiffIcon} />
          <span className="truncate">Can’t check changes</span>
        </div>
      </Tooltip>
    );
  }
  if (comparison.total === 0) return null;

  return (
    <Link
      {...openedLink({ _tag: "Changes", ref: null })}
      className={cn(rowStyle(), "focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered")}
    >
      <Icon icon={FileDiffIcon} className="text-subtle" />
      <span className="min-w-0 flex-1 truncate">Changes</span>
      <ComparisonTotals {...comparison} />
    </Link>
  );
};
