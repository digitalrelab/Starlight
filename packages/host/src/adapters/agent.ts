import type { AgentProviderStatus, AgentUsage } from "@starlight/contracts";
import type { AgentWorkspace } from "@starlight/core";
import { Effect, Option } from "effect";
import { COMMAND_TIMEOUT_MS, output } from "./command.ts";
import { asError } from "./error.ts";
import { parseVersion } from "./version.ts";

const FILE_MANAGER_INSTRUCTIONS =
  "You are the assistant inside Starlight, a desktop file manager. Answer clearly and concisely.";

const READ_ONLY_INSTRUCTIONS = `${FILE_MANAGER_INSTRUCTIONS} You can only reach the user's files through the tools Starlight gives you.`;

export const CODING_INSTRUCTIONS =
  "You're running inside Starlight, a desktop app that shows your replies as Markdown, not in a terminal. The user's project can also hold files that have nothing to do with code, so help with those too.";

export const isCoding = (workspace: Option.Option<AgentWorkspace>) =>
  Option.exists(workspace, ({ coding }) => coding);

export const fileManagerInstructionsFor = (workspace: Option.Option<AgentWorkspace>) =>
  Option.isSome(workspace) ? FILE_MANAGER_INSTRUCTIONS : READ_ONLY_INSTRUCTIONS;

const EFFORT_LABELS: Readonly<Record<string, string>> = { xhigh: "Extra High" };

export const capitalized = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export const effortLabel = (effort: string) => EFFORT_LABELS[effort] ?? capitalized(effort);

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
    const [version, signedIn] = yield* Effect.all(
      [output(executable.value, ["--version"]), account(executable.value)],
      { concurrency: "unbounded" },
    ).pipe(failIfUnresponsive(name));
    if (!signedIn) return { _tag: "SignedOut" } as const;
    return { _tag: "Ready", version: parseVersion(version), ...signedIn } as const;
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
    failIfUnresponsive(name),
    Effect.catch((error) => Effect.succeed(unavailable(error.message))),
  );
