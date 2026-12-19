import { access, constants } from "node:fs/promises";
import { Effect } from "effect";
import { byPlatform } from "./by-platform.ts";

const EXTENSION = byPlatform({ darwin: "", win32: ".exe" });

export const isExecutable = (path: string) =>
  Effect.tryPromise(() => access(path, constants.X_OK)).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );

export const findExecutableFile = (paths: ReadonlyArray<string>) =>
  Effect.findFirst(
    paths.map((path) => `${path}${EXTENSION}`),
    isExecutable,
  );
