import { type ChatMessage, type FileId, imageFilesIn, type ProcessEnded } from "@starlight/contracts";
import { Option } from "effect";
import type { AgentTurnIds, StoredTurn } from "./ports.ts";

export interface RewindPlan {
  readonly since: number;
  readonly removedIds: ReadonlyArray<string>;
  readonly images: ReadonlyArray<FileId>;
  readonly keptUpdates: ReadonlyArray<ProcessEnded>;
  readonly turns: AgentTurnIds;
}

export const planRewind = (
  messages: ReadonlyArray<ChatMessage>,
  turns: ReadonlyArray<StoredTurn>,
  messageId: string,
): Option.Option<RewindPlan> => {
  const firstMessage = messages.findIndex(({ id }) => id === messageId);
  const firstTurn = turns.findIndex((turn) => turn.messageId === messageId);
  const start = messages[firstMessage];
  if (!start || firstTurn < 0) return Option.none();
  const since = start.createdAt;
  const removed = messages.slice(firstMessage);
  const parts = removed.flatMap((message) => message.parts);
  const turnIds = turns.map(({ id }) => id);
  return Option.some({
    since,
    removedIds: removed.map(({ id }) => id),
    images: imageFilesIn(parts),
    keptUpdates: parts
      .filter((part) => part._tag === "ProcessEnded")
      .filter(({ startedAt }) => startedAt < since),
    turns: { kept: turnIds.slice(0, firstTurn), removed: turnIds.slice(firstTurn) },
  });
};
