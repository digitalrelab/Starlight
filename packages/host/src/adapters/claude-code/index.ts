import { deleteSession } from "@anthropic-ai/claude-agent-sdk";
import type { AgentProviderDriver } from "@starlight/core";
import { Effect, Option, Schema } from "effect";
import { capitalized, readStatus } from "#adapters/agent.ts";
import { findCommand, output } from "#adapters/cli.ts";
import { makeInstall } from "#adapters/installer.ts";
import { makeModels } from "./models.ts";
import { makePool } from "./pool.ts";
import { respond } from "./respond.ts";
import { openSession } from "./session.ts";
import { makeUsage } from "./usage.ts";

const findExecutable = findCommand("claude", [".local/bin/claude", ".claude/local/claude"]);

const AuthStatus = Schema.fromJsonString(
  Schema.Struct({
    loggedIn: Schema.Boolean,
    email: Schema.optionalKey(Schema.String),
    subscriptionType: Schema.optionalKey(Schema.String),
  }),
);

const status = readStatus({
  findExecutable,
  signInCommand: "claude auth login",
  account: (executable) =>
    output(executable, ["auth", "status", "--json"]).pipe(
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

const install = makeInstall({ url: "https://claude.ai/install.sh", shell: "/bin/bash" });

export const makeClaudeCodeDriver = (workingDirectory: string): AgentProviderDriver => {
  const pool = makePool(async (resume) => {
    const executable = await Effect.runPromise(findExecutable);
    if (Option.isNone(executable)) throw new Error("Claude Code isn't installed.");
    return openSession(executable.value, workingDirectory, resume);
  });
  return {
    name: "Claude Code",
    status,
    models: makeModels(pool),
    usage: makeUsage(pool),
    prepare: Effect.sync(() => void pool.prepare().catch(() => {})),
    install,
    forget: (session) =>
      Effect.sync(() => pool.forget(session)).pipe(
        Effect.andThen(Effect.tryPromise(() => deleteSession(session, { dir: workingDirectory }))),
        Effect.catch((error) => Effect.logWarning("Claude Code session could not be deleted", error)),
      ),
    respond: respond(pool),
  };
};
