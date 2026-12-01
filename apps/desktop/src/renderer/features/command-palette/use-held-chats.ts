import type { ChatSummary } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { commandPalette } from "#renderer/features/navigation/command-palette.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const NONE: ReadonlyArray<ChatSummary> = [];

export const useHeldChats = () => {
  const { queries } = useStarlight();
  const open = useStore(commandPalette.isOpen);
  const { data, isFetching } = useQuery(queries.chats());
  const [held, setHeld] = useState<ReadonlyArray<ChatSummary>>();
  const settled = isFetching ? undefined : data;
  const next = open ? (held ?? settled) : undefined;
  if (next !== held) setHeld(next);
  const latest = data ?? NONE;
  return { latest, held: next ?? latest };
};
