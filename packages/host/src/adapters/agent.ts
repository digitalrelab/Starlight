import { stripVTControlCharacters } from "node:util";
import { type AgentProviderStatus, type AgentUsage, SubagentId } from "@starlight/contracts";
import type { AgentWorkspace } from "@starlight/core";
import { Effect, Option } from "effect";
import { COMMAND_TIMEOUT_MS, output } from "./command.ts";
import { asError } from "./error.ts";
import { agentEnv } from "./shell.ts";
import { parseVersion } from "./version.ts";

export const AGENT_IDLE_MS = 10 * 60 * 1000;

export const isCoding = (workspace: Option.Option<AgentWorkspace>) =>
  Option.exists(workspace, ({ gitDirectories }) => gitDirectories.length > 0);

export const startedBy = (id: string | undefined) =>
  id === undefined ? {} : { startedBy: SubagentId.make(id) };

export const toolErrorOf = (texts: ReadonlyArray<string>) =>
  stripVTControlCharacters(texts.join("\n")).trim();

const EFFORT_LABELS: Readonly<Record<string, string>> = { xhigh: "Extra High" };

export const capitalized = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export const effortLabel = (effort: string) => EFFORT_LABELS[effort] ?? capitalized(effort);

export const makeEnsureStopped = (name: string, stop: () => Promise<boolean>) => {
  let stopping: Promise<boolean> | undefined;
  return async () => {
    stopping ??= stop().finally(() => {
      stopping = undefined;
    });
    if (await stopping) return;
    throw new Error(
      `Starlight couldn't confirm that ${name} stopped, so this chat can't continue yet. Try again in a moment.`,
    );
  };
};

export const agentOutput = (executable: string, args: ReadonlyArray<string>) =>
  Effect.flatMap(agentEnv, (env) => output(executable, args, { env }));

const failIfUnresponsive = (name: string) =>
  Effect.timeoutOrElse({
    duration: COMMAND_TIMEOUT_MS,
    orElse: () => Effect.fail(new Error(`${name} didn't respond.`)),
  });

type AgentAccount = Omit<Extract<AgentProviderStatus, { _tag: "Ready" }>, "_tag" | "version">;

interface StatusSource {
  readonly name: string;
  readonly findExecutable: Effect.Effect<Option.Option<string>>;
  readonly account: (
    executable: string,
  ) => Effect.Effect<AgentAccount | undefined, { readonly message: string }>;
}

export const readStatus = ({
  name,
  findExecutable,
  account,
}: StatusSource): Effect.Effect<AgentProviderStatus> =>
  Effect.gen(function* () {
    const executable = yield* findExecutable;
    if (Option.isNone(executable)) return { _tag: "NotInstalled" } as const;
    const env = yield* agentEnv;
    const [version, signedIn] = yield* Effect.all(
      [output(executable.value, ["--version"], { env }), account(executable.value)],
      { concurrency: "unbounded" },
    ).pipe(failIfUnresponsive(name));
    if (!signedIn) return { _tag: "SignedOut" } as const;
    return { _tag: "Ready", version: parseVersion(version), ...signedIn } as const;
  }).pipe(Effect.catch((error) => Effect.succeed({ _tag: "Failed", message: error.message } as const)));

export const unavailable = (message: string): AgentUsage => ({ _tag: "Unavailable", message });

interface UsageSource<S> {
  readonly open: () => Promise<S>;
  readonly running: () => Promise<S | undefined>;
}

const readUsage = <A>(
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
    failIfUnresponsive(name),
    Effect.catch((error) => Effect.succeed(unavailable(error.message))),
  );

export const makeUsageReaders = <S, A>(
  name: string,
  { open, running }: UsageSource<S>,
  request: (source: S) => Promise<A>,
  toUsage: (response: A) => AgentUsage,
) => ({
  usage: readUsage(name, () => open().then(request), toUsage),
  usageIfRunning: Effect.flatMap(Effect.promise(running), (source) =>
    source === undefined
      ? Effect.succeedNone
      : Effect.map(
          readUsage(name, () => request(source), toUsage),
          Option.some,
        ),
  ),
});
