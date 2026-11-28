const FIELDS = "input, textarea, select";

export const isEditable = (target: EventTarget | null) =>
  target instanceof Element &&
  ((target instanceof HTMLElement && target.isContentEditable) || target.closest(FIELDS) !== null);
