import { NoteAddIcon, QuoteDownIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type Chat, entryName } from "@starlight/client";
import { clamp, FloatingBar, IconButton, OpenPopup, useShortcuts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import {
  endOfSelection,
  markdownOf,
  readMessageSelection,
  readSelectionEnds,
  sameEnds,
  titleOf,
} from "./message-selection.ts";
import { useToastSaved } from "./use-toast-saved.ts";

const GAP = 8;
const QUOTE_SHORTCUT = ["q"];
const SAVE_SHORTCUT = ["s"];
const DISMISS_SHORTCUT = ["Escape"];

const placeBar = (bar: HTMLElement, transcript: Element) => {
  const selected = readMessageSelection(transcript);
  const end = selected && endOfSelection(selected);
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

interface ActionsProps {
  readonly onQuote: () => void;
  readonly onSave: (() => void) | undefined;
  readonly onDismiss: () => void;
}

const Actions = ({ onQuote, onSave, onDismiss }: ActionsProps) => {
  useShortcuts([
    { shortcut: QUOTE_SHORTCUT, run: onQuote },
    { shortcut: SAVE_SHORTCUT, run: onSave },
    { shortcut: DISMISS_SHORTCUT, run: onDismiss },
  ]);
  return (
    <>
      <OpenPopup close={onDismiss} />
      <IconButton icon={QuoteDownIcon} label="Quote" shortcut={QUOTE_SHORTCUT} onClick={onQuote} />
      <IconButton
        icon={NoteAddIcon}
        label="Save to Notes"
        shortcut={SAVE_SHORTCUT}
        disabled={onSave === undefined}
        onClick={() => onSave?.()}
      />
    </>
  );
};

interface Props {
  readonly chat: Chat;
  readonly transcript: RefObject<HTMLElement | null>;
  readonly onQuote: (markdown: string) => void;
}

export const SelectionBar = ({ chat, transcript, onQuote }: Props) => {
  const { queries, mutations } = useStarlight();
  const bar = useRef<HTMLDivElement>(null);
  const dismissed = useRef(false);
  const [open, setOpen] = useState(false);
  const { data: project } = useQuery(queries.project(chat.projectId));
  const root = project?.mounts[0]?.root;
  const toastSaved = useToastSaved();
  const { mutate: save } = useMutation({
    ...mutations.saveChatNote(chat.id),
    onSuccess: (saved) =>
      toastSaved(saved, "Saved to Notes", splitName({ name: entryName(saved), kind: "file" }).stem),
    meta: { failure: "Couldn’t save the note" },
  });

  const place = () => {
    if (bar.current && transcript.current) placeBar(bar.current, transcript.current);
  };

  const dismiss = () => {
    dismissed.current = true;
    setOpen(false);
  };

  const update = useEffectEvent(() => {
    const selected = transcript.current && readMessageSelection(transcript.current);
    setOpen(selected !== null && !dismissed.current);
    place();
  });

  useEffect(() => {
    let pressed = false;
    let endsBeforePress = readSelectionEnds();
    let frame = 0;
    const updateLater = () => {
      cancelAnimationFrame(frame);
      if (pressed) return;
      frame = requestAnimationFrame(() => update());
    };
    const onSelectionChange = () => {
      const ends = readSelectionEnds();
      if (ends === null || (pressed && !sameEnds(ends, endsBeforePress))) dismissed.current = false;
      updateLater();
    };
    const onKeyDown = ({ key, shiftKey }: KeyboardEvent) => {
      if (shiftKey && key !== "Shift") dismissed.current = false;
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
    document.addEventListener("selectionchange", onSelectionChange);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("pointerup", onRelease, true);
    window.addEventListener("pointercancel", onRelease, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", onSelectionChange);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("pointerup", onRelease, true);
      window.removeEventListener("pointercancel", onRelease, true);
    };
  }, []);

  const placeAgain = useEffectEvent(place);
  useLayoutEffect(() => {
    const column = bar.current?.offsetParent;
    if (!open || !column) return;
    placeAgain();
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => placeAgain());
    });
    observer.observe(column);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [open]);

  const take = (use: (markdown: string, title: string) => void) => {
    const selected = transcript.current && readMessageSelection(transcript.current);
    setOpen(false);
    if (!selected) return;
    const markdown = markdownOf(selected);
    const title = titleOf(selected);
    selected.selection.removeAllRanges();
    if (markdown !== "") use(markdown, title);
  };

  return open ? (
    <FloatingBar
      ref={bar}
      role="group"
      aria-label="Selected text"
      className="bottom-auto z-floating transition-[opacity,scale] duration-150 ease-out select-none motion-reduce:transition-none starting:scale-95 starting:opacity-0"
      onMouseDown={(event) => event.preventDefault()}
    >
      <Actions
        onQuote={() => take(onQuote)}
        onSave={root && (() => take((text, title) => save({ root, title, text })))}
        onDismiss={dismiss}
      />
    </FloatingBar>
  ) : null;
};
