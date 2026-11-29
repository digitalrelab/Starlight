import type { LinkUpdate } from "@starlight/client";
import { toastFailure, toasts } from "@starlight/ui";
import { formatCount } from "#renderer/lib/format.ts";

export const toastLinkUpdate = (update: LinkUpdate) => {
  if (update._tag === "Unfinished") {
    toastFailure("Couldn’t finish updating links", "Some links may be broken.");
    return;
  }
  const { links, documents, failed, unchecked } = update;
  if (links > 0)
    toasts.add({ title: `Updated ${formatCount(links, "link")} in ${formatCount(documents, "document")}` });
  if (failed.length > 0)
    toastFailure(`Couldn’t update links in ${formatCount(failed.length, "document")}`, failed.join(", "));
  if (unchecked > 0)
    toastFailure(
      `Couldn’t check ${formatCount(unchecked, "document")} for links`,
      "It took too long, so some links may be broken.",
    );
};
