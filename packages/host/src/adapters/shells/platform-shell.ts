import type { Effect, Option } from "effect";
import type { Invocation } from "#adapters/process-tree/process-trees.ts";

export interface PlatformShell {
  readonly name: string;
  readonly readVariable: (name: string) => string;
  readonly invoke: (command: string) => Invocation;
  readonly invokeWithMergedOutput: (command: string) => Invocation;
  readonly readPath: (timeout: `${number} seconds`) => Effect.Effect<Option.Option<string>>;
}
