import { formatItems, formatNumber } from "#renderer/lib/format.ts";
import { type SelectionStore, useSelectedCount } from "#renderer/lib/selection.ts";

export const DirectoryFooter = ({
  selection,
  total,
}: {
  readonly selection: SelectionStore;
  readonly total: number;
}) => {
  const selected = useSelectedCount(selection);
  return (
    <footer className="border-t border-default px-4 py-1 text-xs text-subtle tabular-nums">
      {selected > 0 ? `${formatNumber(selected)} of ${formatNumber(total)} selected` : formatItems(total)}
    </footer>
  );
};
