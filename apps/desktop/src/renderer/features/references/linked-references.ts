import { linkTargetOf, type Reference, referenceUrl } from "@starlight/client";

const ATTRIBUTE = "data-linked-reference";

export const linkedReferenceProps = (reference: Reference) => ({ [ATTRIBUTE]: referenceUrl(reference) });

export const linkedReferenceAt = (
  target: EventTarget,
): { readonly element: Element; readonly reference: Reference } | null => {
  const element = target instanceof Element ? target.closest(`[${ATTRIBUTE}]`) : null;
  const url = element?.getAttribute(ATTRIBUTE);
  const linked = url ? linkTargetOf(url) : undefined;
  return element && linked && linked._tag !== "Path" ? { element, reference: linked } : null;
};
