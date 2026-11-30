import type { RepositoryFailed } from "@starlight/core";
import type { Effect } from "effect";
import type { OutputLimits } from "#adapters/command.ts";

export type RunGit = (
  args: ReadonlyArray<string>,
  limits?: OutputLimits,
) => Effect.Effect<string, RepositoryFailed>;
