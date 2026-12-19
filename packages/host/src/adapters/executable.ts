import { homedir } from "node:os";
import { join } from "node:path";
import { Effect, Option } from "effect";
import { byPlatform } from "./by-platform.ts";
import { HOME_BIN } from "./home-bin.ts";
import { isExecutable } from "./is-executable.ts";
import { findInPath } from "./shell.ts";

const SHARED_BINS = byPlatform({ darwin: ["/opt/homebrew/bin", "/usr/local/bin"], win32: [] });
const EXTENSION = byPlatform({ darwin: "", win32: ".exe" });

const firstExecutable = (paths: ReadonlyArray<string>) =>
  Effect.findFirst(
    paths.map((path) => `${path}${EXTENSION}`),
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

export const findInSharedBins = (name: string) => firstExecutable(SHARED_BINS.map((bin) => join(bin, name)));

export const findCommand = (name: string, ...homeLocations: ReadonlyArray<string>) =>
  firstExecutable([join(HOME_BIN, name), ...homeLocations.map((location) => join(homedir(), location))]).pipe(
    orFind(findInSharedBins(name)),
    orFind(findInPath(name)),
  );
