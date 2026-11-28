import { realpath } from "node:fs/promises";
import { Effect, Option } from "effect";
import { asError, isNewer, versionOf } from "./agent.ts";
import { COMMAND_TIMEOUT_MS, output } from "./cli.ts";

export interface Release {
  readonly installedIn: string;
  readonly url: string;
  readonly versionIn: (body: string) => string;
}

const published = async ({ url, versionIn }: Release) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(COMMAND_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Couldn't check for updates (HTTP ${response.status}).`);
  return versionIn(await response.text());
};

const numbersOf = (version: string) => versionOf(version).split(".").map(Number);

export const checkForUpdate = (findExecutable: Effect.Effect<Option.Option<string>>, release: Release) =>
  Effect.gen(function* () {
    const executable = yield* findExecutable;
    if (Option.isNone(executable)) return false;
    const location = yield* Effect.tryPromise({ try: () => realpath(executable.value), catch: asError });
    if (!location.includes(release.installedIn)) return false;
    const [installed, latest] = yield* Effect.all(
      [
        output(executable.value, ["--version"]),
        Effect.tryPromise({ try: () => published(release), catch: asError }),
      ],
      { concurrency: "unbounded" },
    );
    return isNewer(numbersOf(latest), numbersOf(installed));
  }).pipe(Effect.orElseSucceed(() => false));
