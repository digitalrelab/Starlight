import { NoteAddIcon, QuoteDownIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type Chat, entryName } from "@starlight/client";
import { Button, clamp, Icon, type IconProps, OpenPopup, Tooltip, useShortcuts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { endOfSelection, markdownOf, readMessageSelection, titleOf } from "./message-selection.ts";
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

interface ActionProps {
  readonly icon: IconProps["icon"];
  readonly label: string;
  readonly description: string;
  readonly shortcut: ReadonlyArray<string>;
  readonly disabled?: boolean;
  readonly onClick: () => void;
}

const Action = ({ icon, label, description, shortcut, ...props }: ActionProps) => (
  <Tooltip label={description} shortcut={shortcut}>
    <Button className="h-control-sm gap-1 px-2 text-sm" {...props}>
      <Icon icon={icon} size={14} className="text-subtle" />
      {label}
    </Button>
  </Tooltip>
);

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
      <Action
        icon={QuoteDownIcon}
        label="Quote"
        description="Quote in your message"
        shortcut={QUOTE_SHORTCUT}
        onClick={onQuote}
      />
      <Action
        icon={NoteAddIcon}
        label="Save"
        description="Save to Notes"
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

  const update = useEffectEvent(() => {
    setOpen(transcript.current !== null && readMessageSelection(transcript.current) !== null);
    place();
  });

  useEffect(() => {
    let pressed = false;
    let frame = 0;
    const updateLater = () => {
      cancelAnimationFrame(frame);
      if (pressed) return;
      frame = requestAnimationFrame(() => update());
    };
    const onPress = ({ target }: PointerEvent) => {
      if (target instanceof Node && bar.current?.contains(target)) return;
      pressed = true;
      cancelAnimationFrame(frame);
      setOpen(false);
    };
    const onRelease = () => {
      if (!pressed) return;
      pressed = false;
      updateLater();
    };
    document.addEventListener("selectionchange", updateLater);
    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("pointerup", onRelease, true);
    window.addEventListener("pointercancel", onRelease, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", updateLater);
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
    <div
      ref={bar}
      role="group"
      aria-label="Selected text"
      className="absolute z-floating flex gap-0.5 rounded-lg bg-surface-overlay p-1 shadow-overlay transition-[opacity,scale] duration-150 ease-out select-none motion-reduce:transition-none starting:scale-95 starting:opacity-0"
      onMouseDown={(event) => event.preventDefault()}
    >
      <Actions
        onQuote={() => take(onQuote)}
        onSave={root && (() => take((text, title) => save({ root, title, text })))}
        onDismiss={() => setOpen(false)}
      />
    </div>
  ) : null;
};
