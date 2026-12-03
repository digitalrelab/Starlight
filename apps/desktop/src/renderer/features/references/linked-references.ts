import { linkTargetOf, type Reference, referenceUrl } from "@starlight/client";

const ATTRIBUTE = "data-linked-reference";

export const linkedReferenceProps = (reference: Reference) => ({ [ATTRIBUTE]: referenceUrl(reference) });

export const linkedReferenceAt = (target: EventTarget): Reference | null => {
  const url = target instanceof Element && target.closest(`[${ATTRIBUTE}]`)?.getAttribute(ATTRIBUTE);
  const linked = url ? linkTargetOf(url) : undefined;
  return linked && linked._tag !== "Path" ? linked : null;
};
