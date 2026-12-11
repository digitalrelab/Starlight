import { toastFailure } from "@starlight/ui";
import { formatItems, formatNumber } from "#renderer/lib/format.ts";

export const toastFailedItems = (
  failed: ReadonlyArray<Error>,
  titleOf: (items: string) => string,
  participle: string,
) => {
  const [first, ...rest] = failed;
  if (!first) return;
  const more = rest.length > 0 ? ` ${formatNumber(rest.length)} more couldn’t be ${participle}.` : "";
  toastFailure(titleOf(formatItems(failed.length)), `${first.message}${more}`);
};
