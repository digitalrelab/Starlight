import { linkTargetOf, type Reference, referenceUrl } from "@starlight/client";
import { type MenuTarget, menuTargetProps } from "#renderer/lib/target-menu.tsx";

export const linkedReferenceTarget: MenuTarget<Reference> = {
  kind: "linked-reference",
  encode: referenceUrl,
  decode: (url) => {
    const linked = linkTargetOf(url);
    return linked && linked._tag !== "Path" ? linked : null;
  },
};

export const linkedReferenceProps = (reference: Reference) =>
  menuTargetProps(linkedReferenceTarget, reference);
