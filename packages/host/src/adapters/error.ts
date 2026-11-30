import { Effect } from "effect";

export const asError = (cause: unknown) => (cause instanceof Error ? cause : new Error(String(cause)));

export const attempt = <A>(task: (signal: AbortSignal) => Promise<A>) =>
  Effect.tryPromise({ try: task, catch: asError });
