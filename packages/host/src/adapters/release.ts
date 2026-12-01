import { realpath } from "node:fs/promises";
import { Effect, Option } from "effect";
import { agentOutput } from "./agent.ts";
import { fetchText } from "./http.ts";
import { isNewer, parseVersion } from "./version.ts";

export interface Release {
  readonly installPath: string;
  readonly url: string;
  readonly readVersion: (body: string) => string;
}

export const checkForUpdate = (
  findExecutable: Effect.Effect<Option.Option<string>>,
  { installPath, url, readVersion }: Release,
) =>
  Effect.gen(function* () {
    const executable = yield* findExecutable;
    if (Option.isNone(executable)) return false;
    const location = yield* Effect.tryPromise(() => realpath(executable.value));
    if (!location.includes(installPath)) return false;
    const [installed, latest] = yield* Effect.all(
      [
        agentOutput(executable.value, ["--version"]),
        Effect.tryPromise(() => fetchText(url).then(readVersion)),
      ],
      { concurrency: "unbounded" },
    );
    return isNewer(parseVersion(latest), parseVersion(installed));
  }).pipe(Effect.orElseSucceed(() => false));
