import { AgentCutFailed, type AgentProviderDriver } from "@starlight/core";
import { Effect, Option, Schema } from "effect";
import { agentOutput, capitalized, readStatus } from "#adapters/agent.ts";
import { attempt } from "#adapters/error.ts";
import { findCommand } from "#adapters/executable.ts";
import { makeSetup } from "#adapters/setup.ts";
import { parseVersion, requireVersion } from "#adapters/version.ts";
import { cutSession } from "./cut-session.ts";
import { makeGenerate } from "./generate.ts";
import { makeModels } from "./models.ts";
import { makePool } from "./pool.ts";
import { removeSession } from "./remove-session.ts";
import { compact, respond } from "./respond.ts";
import { openSession } from "./session.ts";
import { makeUsage } from "./usage.ts";

const OLDEST_VERSION = "2.1.329";

const findExecutable = findCommand("claude", ".claude/local/claude");

const requireExecutable = async () => {
  const executable = await Effect.runPromise(findExecutable);
  if (Option.isNone(executable)) throw new Error("Claude Code isn't installed.");
  return executable.value;
};

const requireSupported = async (executable: string) => {
  const version = await Effect.runPromise(agentOutput(executable, ["--version"]));
  requireVersion("Claude Code", parseVersion(version), OLDEST_VERSION);
};

const AuthStatus = Schema.fromJsonString(
  Schema.Struct({
    loggedIn: Schema.Boolean,
    email: Schema.optionalKey(Schema.String),
    subscriptionType: Schema.optionalKey(Schema.String),
  }),
);

const status = readStatus({
  name: "Claude Code",
  findExecutable,
  account: (executable) =>
    agentOutput(executable, ["auth", "status", "--json"]).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(AuthStatus)),
      Effect.map((auth) =>
        auth.loggedIn
          ? {
              ...(auth.email ? { account: auth.email } : {}),
              ...(auth.subscriptionType ? { plan: capitalized(auth.subscriptionType) } : {}),
            }
          : undefined,
      ),
    ),
});

export const makeClaudeCodeDriver = (workingDirectory: string): AgentProviderDriver => {
  const pool = makePool(async (resume, workspace, wantsSuggestion) => {
    const executable = await requireExecutable();
    await requireSupported(executable);
    return openSession(executable, workingDirectory, resume, workspace, wantsSuggestion);
  });
  const models = makeModels(pool);
  return {
    name: "Claude Code",
    status,
    models: models.list,
    ...makeUsage(pool),
    prepare: Effect.sync(() => void pool.prepare().catch(() => {})),
    ...makeSetup({
      findExecutable,
      installer: { url: "https://claude.ai/install.sh", shell: "/bin/bash" },
      release: {
        installPath: "/claude/versions/",
        url: "https://downloads.claude.ai/claude-code-releases/stable",
        readVersion: (body) => body,
      },
      signIn: ["auth", "login"],
      onSetUp: () => {
        pool.closeIdle();
        models.reset();
      },
    }),
    release: (session) => attempt(() => pool.release(session)),
    forget: (session) => attempt(() => pool.release(session).then(() => removeSession(session))),
    cut: (session, turns) =>
      attempt(() => pool.release(session).then(() => cutSession(session, turns))).pipe(
        Effect.mapError(({ message }) => new AgentCutFailed({ message, outcome: "Intact" })),
      ),
    canLimitReplies: true,
    generate: makeGenerate(requireExecutable, workingDirectory),
    respond: respond(pool),
    compact: compact(pool),
    suggest: (session) => attempt(() => pool.suggestion(session)).pipe(Effect.map(Option.fromNullishOr)),
  };
};
