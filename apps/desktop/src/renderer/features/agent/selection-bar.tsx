import type { Chat } from "@starlight/client";
import { CopyIcon, NavigationIcon, NotePlusIcon, QuoteIcon } from "@starlight/icons";
import { spacedQuote } from "@starlight/markdown/editor";
import {
  addToast,
  cn,
  FloatingBar,
  floatingBarEntrance,
  IconButton,
  OpenPopup,
  Separator,
  toastFailure,
  useShortcuts,
} from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { RefObject } from "react";
import { useToastUnsavedNote } from "#renderer/features/notes/use-toast-unsaved-note.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { takeMessageSelection } from "./message-selection.ts";
import { useOpenNewChat } from "./use-open-new-chat.ts";
import { useSelectionBar } from "./use-selection-bar.ts";
import { useToastSaved } from "./use-toast-saved.ts";

const COPY_SHORTCUT = ["c"];
const QUOTE_SHORTCUT = ["q"];
const ASK_SHORTCUT = ["a"];
const SAVE_SHORTCUT = ["s"];
const DISMISS_SHORTCUT = ["Escape"];

interface ActionsProps {
  readonly onCopy: () => void;
  readonly onQuote: (() => void) | undefined;
  readonly onAsk: () => void;
  readonly onSave: () => void;
  readonly onDismiss: () => void;
}

const Actions = ({ onCopy, onQuote, onAsk, onSave, onDismiss }: ActionsProps) => {
  useShortcuts([
    { shortcut: COPY_SHORTCUT, run: onCopy },
    { shortcut: QUOTE_SHORTCUT, run: onQuote },
    { shortcut: ASK_SHORTCUT, run: onAsk },
    { shortcut: SAVE_SHORTCUT, run: onSave },
    { shortcut: DISMISS_SHORTCUT, run: onDismiss },
  ]);
  return (
    <>
      <OpenPopup close={onDismiss} />
      <IconButton icon={CopyIcon} label="Copy" shortcut={COPY_SHORTCUT} onClick={onCopy} />
      {onQuote ? (
        <IconButton icon={QuoteIcon} label="Quote" shortcut={QUOTE_SHORTCUT} onClick={onQuote} />
      ) : null}
      <IconButton icon={NavigationIcon} label="Ask in New Chat" shortcut={ASK_SHORTCUT} onClick={onAsk} />
      <Separator />
      <IconButton icon={NotePlusIcon} label="Save to Notes" shortcut={SAVE_SHORTCUT} onClick={onSave} />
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

  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(
      () => addToast({ title: "Copied" }),
      (error: Error) => toastFailure("Couldn’t copy the text", error.message),
    );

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
      className={cn("bottom-auto z-floating select-none", floatingBarEntrance)}
      onMouseDown={(event) => event.preventDefault()}
    >
      <Actions
        onCopy={() => take(({ text }) => copy(text))}
        onQuote={onQuote && (() => take(({ text }) => onQuote(text)))}
        onAsk={() => take(({ text }) => openNewChat(chat.projectId, spacedQuote(text)))}
        onSave={() => take(save)}
        onDismiss={dismiss}
      />
    </FloatingBar>
  ) : null;
};
