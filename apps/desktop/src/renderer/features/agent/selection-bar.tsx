import type { Chat } from "@starlight/client";
import { cn, FloatingBar, floatingBarEntrance, OpenPopup, useShortcuts } from "@starlight/ui";
import type { RefObject } from "react";
import { SelectionActions, type Taken } from "#renderer/features/selection/selection-actions.tsx";
import { takeMessageSelection } from "./message-selection.ts";
import { useSelectionBar } from "./use-selection-bar.ts";

const DISMISS_SHORTCUT = ["Escape"];

const Dismissal = ({ dismiss }: { readonly dismiss: () => void }) => {
  useShortcuts([{ shortcut: DISMISS_SHORTCUT, run: dismiss }]);
  return <OpenPopup close={dismiss} />;
};

interface Props {
  readonly chat: Chat;
  readonly transcript: RefObject<HTMLElement | null>;
  readonly onQuote: ((markdown: string) => void) | undefined;
}

export const SelectionBar = ({ chat, transcript, onQuote }: Props) => {
  const { bar, open, dismiss } = useSelectionBar(transcript);

  const take = (use: (taken: Taken) => void) => {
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
      <Dismissal dismiss={dismiss} />
      <SelectionActions
        projectId={chat.projectId}
        origin={{ _tag: "Chat", id: chat.id }}
        shortcuts
        take={take}
        onQuote={onQuote}
      />
    </FloatingBar>
  ) : null;
};
