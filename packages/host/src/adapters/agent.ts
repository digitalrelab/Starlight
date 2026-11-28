import type { AgentProviderStatus, AgentUsage } from "@starlight/contracts";
import { Effect, Option } from "effect";
import { COMMAND_TIMEOUT_MS, output } from "./cli.ts";

export const AGENT_INSTRUCTIONS =
  "You are the assistant inside Starlight, a desktop file manager. Answer clearly and concisely. You can only reach the user's files through the tools Starlight gives you.";

const EFFORT_LABELS: Readonly<Record<string, string>> = { xhigh: "Extra High" };

export const capitalized = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export const effortLabel = (effort: string) => EFFORT_LABELS[effort] ?? capitalized(effort);

export const asError = (cause: unknown) => (cause instanceof Error ? cause : new Error(String(cause)));

const VERSION = /\d+(?:\.\d+)+\S*/;

export const versionOf = (text: string) => VERSION.exec(text)?.[0] ?? text;

export const isNewer = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) => {
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
};

type AgentAccount = Omit<Extract<AgentProviderStatus, { _tag: "Ready" }>, "_tag" | "version">;

interface StatusSource {
  readonly findExecutable: Effect.Effect<Option.Option<string>>;
  readonly account: (
    executable: string,
  ) => Effect.Effect<AgentAccount | undefined, { readonly message: string }>;
}

export const readStatus = ({ findExecutable, account }: StatusSource): Effect.Effect<AgentProviderStatus> =>
  Effect.gen(function* () {
    const executable = yield* findExecutable;
    if (Option.isNone(executable)) return { _tag: "NotInstalled" } as const;
    const [version, signedIn] = yield* Effect.all(
      [output(executable.value, ["--version"]), account(executable.value)],
      { concurrency: "unbounded" },
    );
    if (!signedIn) return { _tag: "SignedOut" } as const;
    return { _tag: "Ready", version: versionOf(version), ...signedIn } as const;
  }).pipe(Effect.catch((error) => Effect.succeed({ _tag: "Failed", message: error.message } as const)));

export const unavailable = (message: string): AgentUsage => ({ _tag: "Unavailable", message });

export const readUsage = <A>(
  name: string,
  read: () => Promise<A>,
  toUsage: (response: A) => AgentUsage,
): Effect.Effect<AgentUsage> =>
  Effect.tryPromise({ try: read, catch: asError }).pipe(
    Effect.flatMap((response) =>
      Effect.try({
        try: () => toUsage(response),
        catch: () => new Error(`${name} reported usage Starlight can't read.`),
      }),
    ),
    Effect.timeoutOrElse({
      duration: COMMAND_TIMEOUT_MS,
      orElse: () => Effect.succeed(unavailable(`${name} didn't respond.`)),
    }),
    Effect.catch((error) => Effect.succeed(unavailable(error.message))),
  );
