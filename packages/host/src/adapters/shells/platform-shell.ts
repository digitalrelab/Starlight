import type { Effect, Option } from "effect";
import type { Invocation } from "#adapters/process-tree/process-trees.ts";

export type Seconds = `${number} seconds`;

export interface PlatformShell {
  readonly name: string;
  readonly readVariable: (name: string) => string;
  readonly invoke: (command: string) => Invocation;
  readonly invokeWithMergedOutput: (command: string) => Invocation;
  readonly findInPath: (name: string) => Effect.Effect<Option.Option<string>>;
  readonly readPath: (timeout: Seconds) => Effect.Effect<Option.Option<string>>;
}
