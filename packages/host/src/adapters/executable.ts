import { access, constants } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { Effect, Option } from "effect";
import { HOME_BIN } from "./home-bin.ts";
import { findInLoginShell } from "./shell.ts";

const SHARED_BINS = ["/opt/homebrew/bin", "/usr/local/bin"];

export const isExecutable = (path: string) =>
  Effect.tryPromise(() => access(path, constants.X_OK)).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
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

export const findInSharedBins = (name: string) =>
  Effect.findFirst(
    SHARED_BINS.map((bin) => join(bin, name)),
    isExecutable,
  );

export const findCommand = (name: string, ...homeLocations: ReadonlyArray<string>) =>
  Effect.findFirst(
    [join(HOME_BIN, name), ...homeLocations.map((location) => join(homedir(), location))],
    isExecutable,
  ).pipe(orFind(findInSharedBins(name)), orFind(findInLoginShell(name)));
