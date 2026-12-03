import { type EntryRef, entryKey, entryRefOf } from "@starlight/client";

const ATTRIBUTE = "data-linked-entry";

export const linkedEntryProps = (ref: EntryRef) => ({ [ATTRIBUTE]: entryKey(ref) });

export const linkedEntryAt = (target: EventTarget) => {
  const key = target instanceof Element && target.closest(`[${ATTRIBUTE}]`)?.getAttribute(ATTRIBUTE);
  return key ? entryRefOf(key) : null;
};
