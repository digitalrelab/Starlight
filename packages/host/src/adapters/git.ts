import { join } from "node:path";
import { GitSetupFailed, type GitStatus } from "@starlight/contracts";
import { Git } from "@starlight/core";
import { Effect, Layer, Option } from "effect";
import { output } from "./command.ts";
import { findInLoginShell, findInstalled, isExecutable, orFind } from "./executable.ts";
import { parseVersion } from "./version.ts";

const APPLE_PLACEHOLDER = "/usr/bin/git";
const XCODE_SELECT = "/usr/bin/xcode-select";

const findAppleGit = output(XCODE_SELECT, ["-p"]).pipe(
  Effect.flatMap((directory) => Effect.findFirst([join(directory, "usr/bin/git")], isExecutable)),
  Effect.orElseSucceed(() => Option.none<string>()),
);

const findOtherGit = findInLoginShell("git").pipe(
  Effect.map(Option.filter((path) => path !== APPLE_PLACEHOLDER)),
);

const findExecutable = findInstalled("git", []).pipe(orFind(findAppleGit), orFind(findOtherGit));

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
