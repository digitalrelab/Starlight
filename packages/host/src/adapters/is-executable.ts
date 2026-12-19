import { access, constants } from "node:fs/promises";
import { Effect } from "effect";

export const isExecutable = (path: string) =>
  Effect.tryPromise(() => access(path, constants.X_OK)).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );
