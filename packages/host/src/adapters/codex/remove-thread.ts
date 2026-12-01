import { join } from "node:path";
import { removeSessionData } from "#adapters/session-data.ts";
import type { Connection } from "./connection.ts";
import { type Reply, RequestRefused } from "./protocol.ts";

const isMissing = ({ server }: Connection, threadId: string) =>
  server.request("thread/read", { threadId, includeTurns: false }).then(
    () => false,
    (error: unknown) => error instanceof RequestRefused,
  );

const subagentsOf = async ({ server }: Connection, ancestorThreadId: string) => {
  const ids: Array<string> = [];
  let cursor: string | null = null;
  do {
    const page: Reply<"thread/list"> = await server.request("thread/list", { ancestorThreadId, cursor });
    ids.push(...page.data.map(({ id }) => id));
    cursor = page.nextCursor;
  } while (cursor !== null);
  return ids;
};

const deleteThread = async (connection: Connection, threadId: string) => {
  try {
    await connection.server.request("thread/delete", { threadId });
  } catch (error) {
    if (!(await isMissing(connection, threadId))) throw error;
  } finally {
    await removeSessionData(join(connection.home, "generated_images"), threadId);
  }
};

export const removeSubagents = async (connection: Connection, threadId: string) => {
  for (const id of await subagentsOf(connection, threadId)) await deleteThread(connection, id);
};

export const removeThread = async (connection: Connection, threadId: string) => {
  await removeSubagents(connection, threadId);
  await deleteThread(connection, threadId);
};
