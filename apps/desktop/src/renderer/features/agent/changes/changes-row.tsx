import { FileDiffIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { Chat, EntryRef } from "@starlight/client";
import { cn, Icon, rowStyle } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { chatItemLink } from "#renderer/features/navigation/chat-links.ts";
import { ComparisonTotals } from "./comparison-totals.tsx";
import { useComparison } from "./use-comparison.ts";

interface Props {
  readonly chat: Chat;
  readonly workingProjectId: string;
  readonly directory: EntryRef;
}

export const ChangesRow = ({ chat, workingProjectId, directory }: Props) => {
  const comparison = useComparison(workingProjectId, directory);
  if (!comparison) return null;
  if (comparison._tag === "Failed") {
    return (
      <div title={comparison.message} className={cn(rowStyle(), "text-subtle")}>
        <Icon icon={FileDiffIcon} />
        <span className="truncate">Can’t check changes</span>
      </div>
    );
  }
  if (comparison.total === 0) return null;

  return (
    <Link
      {...chatItemLink(chat, { _tag: "Changes", ref: null })}
      state={{ closesToPrevious: true }}
      className={cn(rowStyle(), "focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered")}
    >
      <Icon icon={FileDiffIcon} className="text-subtle" />
      <span className="min-w-0 flex-1 truncate">Changes</span>
      <ComparisonTotals {...comparison} />
    </Link>
  );
};
