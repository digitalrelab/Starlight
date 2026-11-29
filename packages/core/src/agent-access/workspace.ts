import { type Chat, type ChatRepository, LocalSource } from "@starlight/contracts";
import { Effect, Option } from "effect";
import type { AgentWorkspace } from "#ports.ts";
import type { Projects } from "#projects.ts";
import type { Approvals } from "./approvals.ts";

export const workspaceOf = (
  projects: Projects["Service"],
  approvals: Approvals["Service"],
  { id, projectId, access }: Chat,
  repositories: ReadonlyArray<ChatRepository>,
): Effect.Effect<Option.Option<AgentWorkspace>> =>
  Effect.gen(function* () {
    if (projectId === null || access === "read") return Option.none<AgentWorkspace>();
    const { mounts } = yield* projects.get(projectId);
    const candidates = [...repositories.map(({ folder }) => folder), ...mounts.map(({ root }) => root)];
    const found = yield* Effect.forEach(
      candidates.filter(({ source }) => source === LocalSource),
      (folder) => Effect.option(projects.locateDirectory(projectId, folder)),
    );
    const folders = [
      ...new Set(found.flatMap((located) => Option.toArray(located)).map(({ directory }) => directory.id)),
    ];
    const [directory] = folders;
    if (directory === undefined) return Option.none<AgentWorkspace>();
    return Option.some<AgentWorkspace>({
      directory,
      folders,
      unrestricted: access === "full",
      approve: (action) => approvals.request(id, action),
    });
  }).pipe(Effect.orElseSucceed(() => Option.none<AgentWorkspace>()));
