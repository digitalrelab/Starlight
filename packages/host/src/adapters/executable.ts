import { homedir } from "node:os";
import { join } from "node:path";
import { Effect, Option } from "effect";
import { byPlatform } from "./by-platform.ts";
import { findExecutableFile } from "./executable-file.ts";
import { HOME_BIN } from "./home-bin.ts";
import { findInPath } from "./shell.ts";

const SHARED_BINS = byPlatform({ darwin: ["/opt/homebrew/bin", "/usr/local/bin"], win32: [] });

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

export const findInSharedBins = (name: string) =>
  findExecutableFile(SHARED_BINS.map((bin) => join(bin, name)));

export const findCommand = (name: string, ...homeLocations: ReadonlyArray<string>) =>
  findExecutableFile([
    join(HOME_BIN, name),
    ...homeLocations.map((location) => join(homedir(), location)),
  ]).pipe(orFind(findInSharedBins(name)), orFind(findInPath(name)));
