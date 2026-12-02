import type { NoteOrigin } from "@starlight/client";
import { CopyIcon, NavigationIcon, NotePlusIcon, QuoteIcon } from "@starlight/icons";
import { spacedQuote } from "@starlight/markdown/editor";
import { addToast, IconButton, Separator, type Shortcut, toastFailure, useShortcuts } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useAskAgent } from "#renderer/features/entry-actions/ask-agent.tsx";
import { useToastUnsavedNote } from "#renderer/features/notes/use-toast-unsaved-note.ts";
import { useToastSaved } from "#renderer/features/references/use-toast-saved.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const COPY_SHORTCUT = ["c"];
const QUOTE_SHORTCUT = ["q"];
const ASK_SHORTCUT = ["a"];
const SAVE_SHORTCUT = ["s"];

export interface Taken {
  readonly title: string;
  readonly text: string;
}

const copy = ({ text }: Taken) =>
  navigator.clipboard.writeText(text).then(
    () => addToast({ title: "Copied" }),
    (error: Error) => toastFailure("Couldn’t copy the text", error.message),
  );

interface Props {
  readonly projectId: string;
  readonly origin: NoteOrigin;
  readonly shortcuts: boolean;
  readonly take: (use: (taken: Taken) => void) => void;
  readonly onQuote?: ((markdown: string) => void) | undefined;
}

export const SelectionActions = ({ projectId, origin, shortcuts, take, onQuote }: Props) => {
  const { mutations } = useStarlight();
  const askAgent = useAskAgent();
  const toastSaved = useToastSaved();
  const { mutateAsync: rebase } = useMutation(mutations.rebaseLinks(projectId));
  const { mutate: save } = useMutation({
    ...mutations.saveNote(origin),
    onSuccess: (saved) => toastSaved(saved, "Saved to Notes"),
    onError: useToastUnsavedNote(projectId),
  });

  const onCopy = () => take(copy);
  const onQuoteText = onQuote && (() => take(({ text }) => onQuote(text)));
  const quotable = (text: string) =>
    origin._tag === "File"
      ? rebase({ text, base: { _tag: "File", ref: origin.ref } }).catch(() => text)
      : Promise.resolve(text);
  const onAsk = () =>
    take(({ text }) => void quotable(text).then((rebased) => askAgent(projectId, spacedQuote(rebased))));
  const onSave = () => take(save);
  const keyOf = (shortcut: Shortcut) => (shortcuts ? shortcut : undefined);

  useShortcuts(
    shortcuts
      ? [
          { shortcut: COPY_SHORTCUT, run: onCopy },
          { shortcut: QUOTE_SHORTCUT, run: onQuoteText },
          { shortcut: ASK_SHORTCUT, run: onAsk },
          { shortcut: SAVE_SHORTCUT, run: onSave },
        ]
      : [],
  );

  return (
    <>
      <IconButton icon={CopyIcon} label="Copy" shortcut={keyOf(COPY_SHORTCUT)} onClick={onCopy} />
      {onQuoteText ? (
        <IconButton icon={QuoteIcon} label="Quote" shortcut={keyOf(QUOTE_SHORTCUT)} onClick={onQuoteText} />
      ) : null}
      <IconButton
        icon={NavigationIcon}
        label="Ask in New Chat"
        shortcut={keyOf(ASK_SHORTCUT)}
        onClick={onAsk}
      />
      <Separator />
      <IconButton
        icon={NotePlusIcon}
        label="Save to Notes"
        shortcut={keyOf(SAVE_SHORTCUT)}
        onClick={onSave}
      />
    </>
  );
};
