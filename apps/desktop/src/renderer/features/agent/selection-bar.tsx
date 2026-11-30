import { Navigation03Icon, NoteAddIcon, QuoteDownIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { Chat } from "@starlight/client";
import { spacedQuote } from "@starlight/markdown/editor";
import { FloatingBar, IconButton, OpenPopup, Separator, useShortcuts } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { RefObject } from "react";
import { useToastUnsavedNote } from "#renderer/features/notes/use-toast-unsaved-note.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { takeMessageSelection } from "./message-selection.ts";
import { useOpenNewChat } from "./use-open-new-chat.ts";
import { useSelectionBar } from "./use-selection-bar.ts";
import { useToastSaved } from "./use-toast-saved.ts";

const QUOTE_SHORTCUT = ["q"];
const ASK_SHORTCUT = ["a"];
const SAVE_SHORTCUT = ["s"];
const DISMISS_SHORTCUT = ["Escape"];

interface ActionsProps {
  readonly onQuote: (() => void) | undefined;
  readonly onAsk: () => void;
  readonly onSave: () => void;
  readonly onDismiss: () => void;
}

const Actions = ({ onQuote, onAsk, onSave, onDismiss }: ActionsProps) => {
  useShortcuts([
    { shortcut: QUOTE_SHORTCUT, run: onQuote },
    { shortcut: ASK_SHORTCUT, run: onAsk },
    { shortcut: SAVE_SHORTCUT, run: onSave },
    { shortcut: DISMISS_SHORTCUT, run: onDismiss },
  ]);
  return (
    <>
      <OpenPopup close={onDismiss} />
      {onQuote ? (
        <IconButton icon={QuoteDownIcon} label="Quote" shortcut={QUOTE_SHORTCUT} onClick={onQuote} />
      ) : null}
      <IconButton icon={Navigation03Icon} label="Ask in New Chat" shortcut={ASK_SHORTCUT} onClick={onAsk} />
      <Separator />
      <IconButton icon={NoteAddIcon} label="Save to Notes" shortcut={SAVE_SHORTCUT} onClick={onSave} />
    </>
  );
};

interface Props {
  readonly chat: Chat;
  readonly transcript: RefObject<HTMLElement | null>;
  readonly onQuote: ((markdown: string) => void) | undefined;
}

export const SelectionBar = ({ chat, transcript, onQuote }: Props) => {
  const { mutations } = useStarlight();
  const { bar, open, dismiss } = useSelectionBar(transcript);
  const openNewChat = useOpenNewChat();
  const toastSaved = useToastSaved();
  const { mutate: save } = useMutation({
    ...mutations.saveChatNote(chat.id),
    onSuccess: (saved) => toastSaved(saved, "Saved to Notes"),
    onError: useToastUnsavedNote(chat.projectId),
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
        onAsk={() => take(({ text }) => openNewChat(chat.projectId, spacedQuote(text)))}
        onSave={() => take(save)}
        onDismiss={dismiss}
      />
    </FloatingBar>
  ) : null;
};
