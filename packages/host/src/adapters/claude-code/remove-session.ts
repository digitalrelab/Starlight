import { deleteSession } from "@anthropic-ai/claude-agent-sdk";
import { removeSessionData } from "#adapters/session-data.ts";
import { isSystemError, listProjects } from "./session-files.ts";

const removeLeftovers = async (session: string) => {
  const projects = await listProjects();
  await Promise.all(
    projects.flatMap((project) => [
      removeSessionData(project, session),
      removeSessionData(project, session, ".jsonl"),
    ]),
  );
};

export const removeSession = async (session: string) => {
  try {
    await deleteSession(session);
  } catch (error) {
    if (isSystemError(error)) throw error;
  } finally {
    await removeLeftovers(session);
  }
};
