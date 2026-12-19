import { join } from "node:path";
import { Effect, Option } from "effect";
import { byPlatform } from "#adapters/by-platform.ts";
import { output } from "#adapters/command.ts";
import { findInSharedBins, orFind } from "#adapters/executable.ts";
import { isExecutable } from "#adapters/is-executable.ts";
import { findInPath } from "#adapters/shell.ts";

const APPLE_PLACEHOLDER = "/usr/bin/git";

export const XCODE_SELECT = "/usr/bin/xcode-select";

const findAppleGit = output(XCODE_SELECT, ["-p"]).pipe(
  Effect.flatMap((directory) => Effect.findFirst([join(directory, "usr/bin/git")], isExecutable)),
  Effect.orElseSucceed(() => Option.none<string>()),
);

const findOtherGit = findInPath("git").pipe(Effect.map(Option.filter((path) => path !== APPLE_PLACEHOLDER)));

export const findExecutable = byPlatform({
  darwin: findInSharedBins("git").pipe(orFind(findAppleGit), orFind(findOtherGit)),
  win32: findInPath("git"),
});
