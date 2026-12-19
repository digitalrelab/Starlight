import type { ChatMessage, ChatQueue, Draft } from "@starlight/client";
import { FindBar, type Finding } from "@starlight/ui";
import type { Virtualizer } from "@tanstack/react-virtual";
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { highlightChat } from "./chat-highlights.ts";
import { createChatSearch, type Matches, stepMatch } from "./chat-matches.ts";
import { selectionIn } from "./message-selection.ts";

interface Props {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly draft: Draft | null;
  readonly queued: ChatQueue["messages"];
  readonly list: RefObject<HTMLDivElement | null>;
  readonly virtualizer: Virtualizer<HTMLDivElement, Element>;
}

export const ChatFind = ({ open, onOpenChange, messages, draft, queued, list, virtualizer }: Props) => {
  const [search] = useState(createChatSearch);
  const highlights = useRef<ReturnType<typeof highlightChat> | null>(null);
  const [text, setText] = useState("");
  const [matches, setMatches] = useState<Matches>();
  const previousFocus = useRef<HTMLElement | null>(null);
  const query = open ? text : "";
  const results = matches?.query === query ? matches : undefined;
  const active = results?.active;

  useEffect(() => {
    if (!query) return;
    return search(query, messages, draft ? [draft, ...queued] : queued, setMatches);
  }, [search, query, messages, draft, queued]);

  const highlighted = active ? query : "";
  useLayoutEffect(() => {
    if (!list.current || !highlighted) return;
    const created = highlightChat(list.current, virtualizer, highlighted);
    highlights.current = created;
    return () => {
      created.dispose();
      highlights.current = null;
    };
  }, [list, virtualizer, highlighted]);

  useLayoutEffect(() => {
    if (active) highlights.current?.show(active);
  }, [active]);

  const find = (value: string) => {
    setText(value);
    setMatches(undefined);
  };

  const step = (direction: 1 | -1) => {
    setMatches((previous) => previous && stepMatch(previous, direction));
  };

  const finding: Finding = {
    open,
    text,
    tally: results,
    show: () => {
      if (open) return;
      previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const selected = list.current && selectionIn(list.current)?.toString();
      if (selected && !selected.includes("\n")) find(selected);
      onOpenChange(true);
    },
    find,
    next: () => step(1),
    previous: () => step(-1),
    close: () => {
      onOpenChange(false);
      setMatches(undefined);
      previousFocus.current?.focus({ preventScroll: true });
      previousFocus.current = null;
    },
  };

  return <FindBar finding={finding} label="Find in chat" />;
};
