import { access, constants, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { Effect, Option } from "effect";
import { byPlatform } from "./by-platform.ts";
import { HOME_BIN } from "./home-bin.ts";
import { loginPath } from "./shell.ts";

const SHARED_BINS = byPlatform({ darwin: ["/opt/homebrew/bin", "/usr/local/bin"], win32: [] });
const EXTENSION = byPlatform({ darwin: "", win32: ".exe" });

export const isExecutable = (path: string) =>
  Effect.tryPromise(async () => {
    await access(path, constants.X_OK);
    return (await stat(path)).isFile();
  }).pipe(Effect.orElseSucceed(() => false));

const findIn = (directories: ReadonlyArray<string>, name: string) =>
  Effect.findFirst(
    directories.map((directory) => join(directory, `${name}${EXTENSION}`)),
    isExecutable,
  );

export const requireExecutable = (findExecutable: Effect.Effect<Option.Option<string>>) =>
  Effect.flatMap(
    findExecutable,
    Option.match({
      onNone: () => Effect.fail(new Error("Install it first.")),
      onSome: Effect.succeed,
    }),
  );

export const orFind = (next: Effect.Effect<Option.Option<string>>) =>
  Effect.flatMap((found: Option.Option<string>) => (Option.isSome(found) ? Effect.succeed(found) : next));

export const findInSharedBins = (name: string) => findIn(SHARED_BINS, name);

export const findInPath = (name: string) =>
  Effect.flatMap(loginPath, (path) =>
    findIn(
      Option.getOrElse(path, () => "")
        .split(delimiter)
        .filter(isAbsolute),
      name,
    ),
  );

export const findCommand = (name: string, ...homeDirectories: ReadonlyArray<string>) =>
  findIn([HOME_BIN, ...homeDirectories.map((directory) => join(homedir(), directory))], name).pipe(
    orFind(findInSharedBins(name)),
    orFind(findInPath(name)),
  );
