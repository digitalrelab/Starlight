import { NoteAddIcon, QuoteDownIcon } from "@hugeicons-pro/core-stroke-rounded";
import { entryName } from "@starlight/client";
import { FloatingBar, IconButton, OpenPopup, useShortcuts } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { RefObject } from "react";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { takeMessageSelection } from "./message-selection.ts";
import { useSelectionBar } from "./use-selection-bar.ts";
import { useToastSaved } from "./use-toast-saved.ts";

const QUOTE_SHORTCUT = ["q"];
const SAVE_SHORTCUT = ["s"];
const DISMISS_SHORTCUT = ["Escape"];

interface ActionsProps {
  readonly onQuote: (() => void) | undefined;
  readonly onSave: () => void;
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
      {onQuote ? (
        <IconButton icon={QuoteDownIcon} label="Quote" shortcut={QUOTE_SHORTCUT} onClick={onQuote} />
      ) : null}
      <IconButton icon={NoteAddIcon} label="Save to Notes" shortcut={SAVE_SHORTCUT} onClick={onSave} />
    </>
  );
};

interface Props {
  readonly chatId: string;
  readonly transcript: RefObject<HTMLElement | null>;
  readonly onQuote: ((markdown: string) => void) | undefined;
}

export const SelectionBar = ({ chatId, transcript, onQuote }: Props) => {
  const { mutations } = useStarlight();
  const { bar, open, dismiss } = useSelectionBar(transcript);
  const toastSaved = useToastSaved();
  const { mutate: save } = useMutation({
    ...mutations.saveChatNote(chatId),
    onSuccess: (saved) =>
      toastSaved(saved, "Saved to Notes", splitName({ name: entryName(saved), kind: "file" }).stem),
    meta: { failure: "Couldn’t save the note" },
  });

  const take = (use: (taken: { readonly title: string; readonly text: string }) => void) => {
    dismiss();
    const taken = transcript.current && takeMessageSelection(transcript.current);
    if (taken) use(taken);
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
        onQuote={onQuote && (() => take(({ text }) => onQuote(text)))}
        onSave={() => take(save)}
        onDismiss={dismiss}
      />
    </FloatingBar>
  ) : null;
};
