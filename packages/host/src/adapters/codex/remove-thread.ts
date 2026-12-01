import { join } from "node:path";
import { removeSessionData } from "#adapters/session-data.ts";
import type { Connection } from "./connection.ts";
import { type Reply, RequestRefused } from "./protocol.ts";

const isMissing = ({ server }: Connection, threadId: string) =>
  server.request("thread/read", { threadId, includeTurns: false }).then(
    () => false,
    (error: unknown) => error instanceof RequestRefused,
  );

const subagentsOf = async ({ server }: Connection, parentThreadId: string) => {
  const ids: Array<string> = [];
  let cursor: string | null = null;
  do {
    const page: Reply<"thread/list"> = await server.request("thread/list", { parentThreadId, cursor });
    ids.push(...page.data.map(({ id }) => id));
    cursor = page.nextCursor;
  } while (cursor !== null);
  return ids;
};

export const removeSubagents = async (connection: Connection, threadId: string): Promise<void> => {
  for (const id of await subagentsOf(connection, threadId)) await removeThread(connection, id);
};

export const removeThread = async (connection: Connection, threadId: string) => {
  const { server, home } = connection;
  await removeSubagents(connection, threadId);
  try {
    await server.request("thread/delete", { threadId });
  } catch (error) {
    if (!(await isMissing(connection, threadId))) throw error;
  } finally {
    await removeSessionData(join(home, "generated_images"), threadId);
  }
};
