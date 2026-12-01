import { AgentCutFailed, type AgentTurnIds, type CutSession } from "@starlight/core";
import { Option } from "effect";
import { asError } from "#adapters/error.ts";
import type { Connection } from "./connection.ts";
import type { Permissions } from "./permissions.ts";
import type { Reply } from "./protocol.ts";

const PAGE_SIZE = 50;

const STILL_REPLYING = "Codex is still replying. Try again.";

const UNREADABLE = "Starlight can’t read this chat’s history in Codex.";

const findCut = async ({ server }: Connection, threadId: string, { kept, removed }: AgentTurnIds) => {
  const keptIds = new Set<string | null>(kept);
  const removedIds = new Set<string | null>(removed);
  let cutBefore: string | null = null;
  let cursor: string | null = null;
  do {
    const page: Reply<"thread/turns/list"> = await server.request("thread/turns/list", {
      threadId,
      cursor,
      limit: PAGE_SIZE,
      sortDirection: "desc",
      itemsView: "summary",
    });
    for (const { id, status, items } of page.data) {
      if (status === "inProgress") throw new Error(STILL_REPLYING);
      const prompt = items.find(({ type }) => type === "userMessage");
      if (!prompt) continue;
      if (keptIds.has(prompt.clientId)) return { cutBefore, keepsTurns: true };
      if (!removedIds.has(prompt.clientId)) throw new Error(UNREADABLE);
      cutBefore = id;
    }
    cursor = page.nextCursor;
  } while (cursor !== null);
  return { cutBefore, keepsTurns: false };
};

const revert = async (
  connection: Connection,
  threadId: string,
  turns: AgentTurnIds,
  beforeTurnId: string,
) => {
  try {
    await connection.server.request("thread/revert", { threadId, beforeTurnId });
  } catch (error) {
    const { message } = asError(error);
    const left = await findCut(connection, threadId, turns).catch(() => undefined);
    if (!left) throw new AgentCutFailed({ message, outcome: "Unknown" });
    if (left.cutBefore !== null) throw new AgentCutFailed({ message, outcome: "Intact" });
  }
};

export const cutThread = async (
  connection: Connection,
  threadId: string,
  turns: AgentTurnIds,
  lockedDown: Permissions,
): Promise<CutSession> => {
  const { server, threads } = connection;
  const renamedTurns = new Map<string, string>();
  const { cutBefore, keepsTurns } = await findCut(connection, threadId, turns);
  if (cutBefore === null) return { session: Option.some(threadId), renamedTurns };
  if (!keepsTurns) return { session: Option.none(), renamedTurns };
  const loaded = threads.has(threadId);
  if (!loaded) {
    await server
      .request("thread/resume", { ...lockedDown.thread, threadId, excludeTurns: true })
      .catch((error: unknown) => {
        throw new AgentCutFailed({ message: asError(error).message, outcome: "Intact" });
      });
  }
  try {
    await revert(connection, threadId, turns, cutBefore);
  } finally {
    if (!loaded) await server.request("thread/unsubscribe", { threadId }).catch(() => {});
  }
  return { session: Option.some(threadId), renamedTurns };
};
