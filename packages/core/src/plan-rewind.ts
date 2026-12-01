import { type ChatMessage, isUpdatePart, type UpdatePart } from "@starlight/contracts";
import { Option } from "effect";
import type { AgentTurnIds, StoredTurn } from "./ports.ts";

interface RewindPlan {
  readonly since: number;
  readonly removed: ReadonlyArray<ChatMessage>;
  readonly keptUpdates: ReadonlyArray<UpdatePart>;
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
  const turnIds = turns.map(({ id }) => id);
  return Option.some({
    since,
    removed,
    keptUpdates: removed
      .flatMap(({ parts }) => parts)
      .filter(isUpdatePart)
      .filter((update) => update._tag === "PullRequestMerged" || update.startedAt < since),
    turns: { kept: turnIds.slice(0, firstTurn), removed: turnIds.slice(firstTurn) },
  });
};
