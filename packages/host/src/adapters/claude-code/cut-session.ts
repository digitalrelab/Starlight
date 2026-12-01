import { open } from "node:fs/promises";
import { forkSession } from "@anthropic-ai/claude-agent-sdk";
import type { AgentTurnIds, CutSession } from "@starlight/core";
import { Option, Schema } from "effect";
import { removeSession } from "./remove-session.ts";
import { findSessionFile } from "./session-files.ts";

const UNREADABLE = "Starlight can’t read this chat’s history in Claude Code.";

const decodeEntry = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      uuid: Schema.String,
      parentUuid: Schema.NullOr(Schema.String),
      forkedFrom: Schema.optionalKey(Schema.Struct({ messageUuid: Schema.String })),
    }),
  ),
);

async function* readEntries(session: string) {
  const path = await findSessionFile(session);
  if (path === undefined) throw new Error(UNREADABLE);
  const file = await open(path);
  for await (const line of file.readLines()) {
    const entry = decodeEntry(line);
    if (Option.isSome(entry)) yield entry.value;
  }
}

const readParents = async (session: string, ids: ReadonlySet<string>) => {
  const parents = new Map<string, string | null>();
  for await (const { uuid, parentUuid } of readEntries(session)) {
    if (ids.has(uuid) && !parents.has(uuid)) parents.set(uuid, parentUuid);
  }
  return parents;
};

const readRenamed = async (fork: string, ids: ReadonlySet<string>) => {
  const renamed = new Map<string, string>();
  for await (const { uuid, forkedFrom } of readEntries(fork)) {
    if (forkedFrom && ids.has(forkedFrom.messageUuid)) renamed.set(forkedFrom.messageUuid, uuid);
  }
  return renamed;
};

export const cutSession = async (session: string, { kept, removed }: AgentTurnIds): Promise<CutSession> => {
  const ids = new Set([...kept, ...removed]);
  const parents = await readParents(session, ids);
  if (parents.size === 0) throw new Error(UNREADABLE);
  const keptHere = kept.filter((id) => parents.has(id));
  const firstRemoved = removed.find((id) => parents.has(id));
  if (firstRemoved === undefined) return { session: Option.some(session), renamedTurns: new Map() };
  if (keptHere.length === 0) return { session: Option.none(), renamedTurns: new Map() };
  const end = parents.get(firstRemoved);
  if (!end) throw new Error(UNREADABLE);

  const { sessionId: fork } = await forkSession(session, { upToMessageId: end });
  try {
    const renamedTurns = await readRenamed(fork, ids);
    if (renamedTurns.size !== keptHere.length || !keptHere.every((id) => renamedTurns.has(id)))
      throw new Error(UNREADABLE);
    return { session: Option.some(fork), renamedTurns };
  } catch (error) {
    await removeSession(fork).catch(() => {});
    throw error;
  }
};
