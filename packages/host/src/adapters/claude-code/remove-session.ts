import { readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { deleteSession } from "@anthropic-ai/claude-agent-sdk";
import { removeSessionData } from "#adapters/session-data.ts";

const isSystemError = (error: unknown): error is NodeJS.ErrnoException =>
  error instanceof Error && "code" in error;

const listProjects = async () => {
  const root = join(process.env["CLAUDE_CONFIG_DIR"] || join(homedir(), ".claude"), "projects");
  try {
    const entries = await readdir(root, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map(({ name }) => join(root, name));
  } catch (error) {
    if (isSystemError(error) && error.code === "ENOENT") return [];
    throw error;
  }
};

export const removeSession = async (session: string) => {
  await deleteSession(session).catch((error: unknown) => {
    if (isSystemError(error)) throw error;
  });
  for (const project of await listProjects()) {
    await removeSessionData(project, session);
    await removeSessionData(project, session, ".jsonl");
  }
};
