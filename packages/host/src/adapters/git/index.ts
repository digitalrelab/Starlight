import { GitSetupFailed, type GitStatus } from "@starlight/contracts";
import { Git } from "@starlight/core";
import { Effect, Layer, Option } from "effect";
import { output } from "#adapters/command.ts";
import { parseVersion } from "#adapters/version.ts";
import { findExecutable, XCODE_SELECT } from "./executable.ts";

const readSetting = (executable: string, key: string) =>
  output(executable, ["--git-dir=/dev/null", "config", "--get", key]).pipe(Effect.orElseSucceed(() => ""));

const status: Effect.Effect<GitStatus> = Effect.gen(function* () {
  const executable = yield* findExecutable;
  if (Option.isNone(executable)) return { _tag: "NotInstalled" } as const;
  const [version, name, email] = yield* Effect.all(
    [
      output(executable.value, ["--version"]),
      readSetting(executable.value, "user.name"),
      readSetting(executable.value, "user.email"),
    ],
    { concurrency: "unbounded" },
  );
  const author = name && email ? { name, email } : null;
  return { _tag: "Ready", version: parseVersion(version), author } as const;
}).pipe(Effect.catch((error) => Effect.succeed({ _tag: "Failed", message: error.message } as const)));

export const GitLive = Layer.succeed(Git)({
  status,
  install: output(XCODE_SELECT, ["--install"]).pipe(
    Effect.asVoid,
    Effect.mapError(
      () =>
        new GitSetupFailed({
          reason: "macOS couldn’t start the installer. Run xcode-select --install in Terminal.",
        }),
    ),
  ),
});
