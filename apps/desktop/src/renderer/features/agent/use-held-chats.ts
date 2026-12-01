import type { ChatSummary } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

const NONE: ReadonlyArray<ChatSummary> = [];

export interface HeldChats {
  readonly latest: ReadonlyArray<ChatSummary>;
  readonly held: ReadonlyArray<ChatSummary>;
}

export const useHeldChats = (open: boolean): HeldChats => {
  const { queries } = useStarlight();
  const { data, isFetching } = useQuery(queries.chats());
  const [held, setHeld] = useState<ReadonlyArray<ChatSummary>>();
  const settled = isFetching ? undefined : data;
  const next = open ? (held ?? settled) : undefined;
  if (next !== held) setHeld(next);
  const latest = data ?? NONE;
  return { latest, held: next ?? latest };
};
