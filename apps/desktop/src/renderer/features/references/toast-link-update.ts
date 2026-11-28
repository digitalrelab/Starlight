import type { LinkUpdate } from "@starlight/client";
import { toastFailure, toasts } from "@starlight/ui";
import { formatCount } from "#renderer/lib/format.ts";

export const toastLinkUpdate = ({ links, documents, failed, unchecked }: LinkUpdate) => {
  if (links > 0)
    toasts.add({ title: `Updated ${formatCount(links, "link")} in ${formatCount(documents, "document")}` });
  if (failed.length > 0)
    toastFailure(`Couldn’t update links in ${formatCount(failed.length, "document")}`, failed.join(", "));
  if (unchecked > 0)
    toastFailure(
      `Couldn’t check ${formatCount(unchecked, "document")} for links`,
      "It took too long. Links in them to what you moved may be broken.",
    );
};
