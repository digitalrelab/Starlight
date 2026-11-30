import { clamp } from "@starlight/ui";
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import {
  endOfSelection,
  type MessageSelection,
  readMessageSelection,
  readSelectionEnds,
  sameEnds,
  surroundsMessages,
} from "./message-selection.ts";

const GAP = 8;
const EXTENDING_KEYS = /^(?:Arrow|Page|Home$|End$)/;

const placeBar = (bar: HTMLElement, transcript: Element, selected: MessageSelection) => {
  const end = endOfSelection(selected);
  const column = bar.offsetParent?.getBoundingClientRect();
  if (!end || !column) return;
  const { line, backward } = end;
  const { offsetWidth: width, offsetHeight: height } = bar;
  const view = transcript.getBoundingClientRect();
  const above = line.top - GAP - height;
  const below = line.bottom + GAP;
  const fitsAbove = above >= view.top + GAP;
  const fitsBelow = below + height <= view.bottom - GAP;
  const top = fitsAbove && (backward || !fitsBelow) ? above : below;
  const center = (backward ? line.left : line.right) - column.left;
  bar.style.top = `${Math.round(top - column.top)}px`;
  bar.style.left = `${Math.round(clamp(center - width / 2, 0, column.width - width))}px`;
};

export const useSelectionBar = (transcript: RefObject<HTMLElement | null>) => {
  const bar = useRef<HTMLDivElement>(null);
  const dismissed = useRef(false);
  const [open, setOpen] = useState(false);

  const dismiss = () => {
    dismissed.current = true;
    setOpen(false);
  };

  const update = useEffectEvent(() => {
    const view = transcript.current;
    const selected = view && !dismissed.current ? readMessageSelection(view) : null;
    setOpen(selected !== null);
    if (view && selected && bar.current) placeBar(bar.current, view, selected);
  });

  const clearFrom = useEffectEvent((target: EventTarget | null) => {
    const view = transcript.current;
    if (view && target instanceof Element && view.contains(target) && surroundsMessages(target))
      readMessageSelection(view)?.selection.removeAllRanges();
  });

  useEffect(() => {
    const tracking = new AbortController();
    const { signal } = tracking;
    const early = { capture: true, signal };
    let pressed = false;
    let endsBeforePress = readSelectionEnds();
    let frame = 0;
    const updateLater = () => {
      cancelAnimationFrame(frame);
      if (!pressed) frame = requestAnimationFrame(() => update());
    };
    const onPress = ({ target }: PointerEvent) => {
      if (target instanceof Node && bar.current?.contains(target)) return;
      pressed = true;
      endsBeforePress = readSelectionEnds();
      dismissed.current = endsBeforePress !== null;
      cancelAnimationFrame(frame);
      setOpen(false);
    };
    const onRelease = () => {
      if (!pressed) return;
      pressed = false;
      if (!sameEnds(readSelectionEnds(), endsBeforePress)) dismissed.current = false;
      updateLater();
    };
    const onSelectionChange = () => {
      const ends = readSelectionEnds();
      if (ends === null || (pressed && !sameEnds(ends, endsBeforePress))) dismissed.current = false;
      updateLater();
    };
    const onKeyDown = ({ key, shiftKey }: KeyboardEvent) => {
      if (shiftKey && EXTENDING_KEYS.test(key)) dismissed.current = false;
    };
    const onClick = ({ target, shiftKey }: MouseEvent) => {
      if (dismissed.current && !shiftKey) clearFrom(target);
    };
    window.addEventListener("pointerdown", onPress, early);
    window.addEventListener("pointerup", onRelease, early);
    window.addEventListener("pointercancel", onRelease, early);
    window.addEventListener("keydown", onKeyDown, early);
    window.addEventListener("click", onClick, { signal });
    document.addEventListener("selectionchange", onSelectionChange, { signal });
    return () => {
      cancelAnimationFrame(frame);
      tracking.abort();
    };
  }, []);

  useLayoutEffect(() => {
    const column = bar.current?.offsetParent;
    if (!open || !column) return;
    const observer = new ResizeObserver(() => update());
    observer.observe(column);
    return () => observer.disconnect();
  }, [open]);

  return { bar, open, dismiss };
};
