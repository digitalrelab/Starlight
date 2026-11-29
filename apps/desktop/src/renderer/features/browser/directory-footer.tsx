import type { EntryRef } from "@starlight/client";
import { directoryKey } from "#renderer/features/navigation/directory-search.ts";
import { RepositoryButton } from "#renderer/features/repositories/repository-button.tsx";
import { formatItems, formatNumber, formatTotal } from "#renderer/lib/format.ts";
import { type SelectionStore, useSelectedCount } from "#renderer/lib/selection.ts";

export const DirectoryFooter = ({
  projectId,
  directory,
  selection,
  total,
  hasMore = false,
}: {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly selection: SelectionStore;
  readonly total: number;
  readonly hasMore?: boolean;
}) => {
  const selected = useSelectedCount(selection);
  return (
    <footer className="flex items-center justify-between gap-4 border-t border-default px-4 py-1 text-xs text-subtle tabular-nums">
      <span className="shrink-0">
        {selected > 0
          ? `${formatNumber(selected)} of ${formatTotal(total, hasMore)} selected`
          : hasMore
            ? `${formatTotal(total, hasMore)} items`
            : formatItems(total)}
      </span>
      {directory ? (
        <RepositoryButton key={directoryKey(directory)} projectId={projectId} directory={directory} />
      ) : null}
    </footer>
  );
};
