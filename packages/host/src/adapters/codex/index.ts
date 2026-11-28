import { type AgentModel, type ModelChoice, ModelId } from "@starlight/contracts";
import {
  type AgentProviderDriver,
  type AgentToolkit,
  type AgentTurnEvent,
  AgentTurnFailed,
} from "@starlight/core";
import { Cause, Effect, Option, Queue, Schema, Stream } from "effect";
import { AGENT_INSTRUCTIONS, capitalized, effortLabel, readStatus } from "#adapters/agent.ts";
import { asError } from "#adapters/error.ts";
import { makeSetup } from "#adapters/setup.ts";
import { isNewer } from "#adapters/version.ts";
import type { Inbound } from "./app-server.ts";
import { type Connection, findExecutable, makeConnector } from "./connection.ts";
import { answerToolCalls, threadTools, toolEventOf } from "./tools.ts";
import { makeUsage } from "./usage.ts";

interface CodexModel {
  readonly model: string;
  readonly displayName: string;
  readonly hidden: boolean;
  readonly supportedReasoningEfforts: ReadonlyArray<{ readonly reasoningEffort: string }>;
  readonly defaultReasoningEffort: string;
  readonly upgrade: string | null;
}

interface CodexAccount {
  readonly account: {
    readonly type: string;
    readonly email?: string | null;
    readonly planType?: string;
  } | null;
}

interface Opened {
  readonly thread: { readonly id: string };
}

interface TurnCompleted {
  readonly turn: { readonly status: string; readonly error: { readonly message: string } | null };
}

const decodeChannel = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ tag_name: Schema.String })),
);

const VERSIONED_SLUG = /^gpt-([\d.]+)-(.+)$/;

const lineOf = (slug: string) => {
  const match = VERSIONED_SLUG.exec(slug);
  return match?.[1] && match[2] ? { family: match[2], version: match[1] } : undefined;
};

const isLegacy = (model: CodexModel, catalog: ReadonlyArray<CodexModel>) => {
  if (model.upgrade !== null) return true;
  const line = lineOf(model.model);
  return (
    line !== undefined &&
    catalog.some((other) => {
      const candidate = lineOf(other.model);
      return candidate?.family === line.family && isNewer(candidate.version, line.version);
    })
  );
};

const catalogs = new WeakMap<Connection, Promise<ReadonlyArray<CodexModel>>>();

const listModels = (connection: Connection) => {
  const known = catalogs.get(connection);
  if (known) return known;
  const catalog = fetchModels(connection);
  catalogs.set(connection, catalog);
  void catalog.catch(() => catalogs.delete(connection));
  return catalog;
};

const fetchModels = async ({ server }: Connection) => {
  const models: Array<CodexModel> = [];
  let cursor: string | null = null;
  do {
    const page: { data: ReadonlyArray<CodexModel>; nextCursor: string | null } = await server.request(
      "model/list",
      {
        cursor,
      },
    );
    models.push(...page.data);
    cursor = page.nextCursor;
  } while (cursor !== null);
  return models.filter((model) => !model.hidden);
};

export const makeCodexDriver = (workingDirectory: string): AgentProviderDriver => {
  const { connect, retire } = makeConnector(workingDirectory);

  const thread = (connection: Connection, model: ModelChoice) => ({
    model: model.model,
    cwd: workingDirectory,
    sandbox: "read-only",
    approvalPolicy: "never",
    baseInstructions: AGENT_INSTRUCTIONS,
    config: connection.isolation,
  });

  const openThread = async (
    connection: Connection,
    session: Option.Option<string>,
    model: ModelChoice,
    toolkit: Option.Option<AgentToolkit>,
  ) => {
    if (Option.isSome(session) && connection.threads.has(session.value)) return session.value;
    const params = thread(connection, model);
    const { thread: opened } = await (Option.isSome(session)
      ? connection.server.request<Opened>("thread/resume", {
          ...params,
          threadId: session.value,
          excludeTurns: true,
        })
      : connection.server.request<Opened>("thread/start", { ...params, ...threadTools(toolkit) }));
    connection.threads.add(opened.id);
    return opened.id;
  };

  const effortOf = async (connection: Connection, model: ModelChoice) =>
    model.effort ??
    (await listModels(connection)).find((candidate) => candidate.model === model.model)
      ?.defaultReasoningEffort;

  const status = readStatus({
    findExecutable,
    account: () =>
      Effect.tryPromise({
        try: () => connect().then(({ server }) => server.request<CodexAccount>("account/read", {})),
        catch: asError,
      }).pipe(
        Effect.map(({ account }) =>
          account
            ? {
                ...(account.email ? { account: account.email } : {}),
                ...(account.planType
                  ? { plan: capitalized(account.planType) }
                  : account.type === "apiKey"
                    ? { plan: "API key" }
                    : {}),
              }
            : undefined,
        ),
      ),
  });

  return {
    name: "Codex",
    status,
    ...makeSetup({
      findExecutable,
      installer: {
        url: "https://chatgpt.com/codex/install.sh",
        shell: "/bin/sh",
        env: { CODEX_NON_INTERACTIVE: "1" },
      },
      release: {
        installPath: "/packages/standalone/",
        url: "https://releases.openai.com/codex/channels/latest",
        readVersion: (body) => decodeChannel(body).tag_name,
      },
      signIn: ["login"],
      onSetUp: retire,
    }),
    models: Effect.tryPromise(() => connect().then(listModels)).pipe(
      Effect.map((models) =>
        models.map((model): AgentModel => ({
          id: ModelId.make(model.model),
          name: model.displayName,
          efforts: model.supportedReasoningEfforts.map(({ reasoningEffort }) => ({
            id: reasoningEffort,
            label: effortLabel(reasoningEffort),
          })),
          legacy: isLegacy(model, models),
        })),
      ),
      Effect.orElseSucceed((): ReadonlyArray<AgentModel> => []),
    ),
    usage: makeUsage(connect),
    prepare: Effect.sync(() => void connect().catch(() => {})),
    forget: (session) =>
      Effect.tryPromise(() =>
        connect().then(({ server, threads }) => {
          threads.delete(session);
          return server.request("thread/delete", { threadId: session });
        }),
      ).pipe(Effect.catch((error) => Effect.logWarning("Codex thread could not be deleted", error))),
    respond: ({ prompt, session, model, toolkit }) =>
      Stream.callback<AgentTurnEvent, AgentTurnFailed>((queue) =>
        Effect.gen(function* () {
          const connection = yield* Effect.tryPromise({ try: connect, catch: AgentTurnFailed.from });
          yield* Effect.acquireRelease(Effect.sync(connection.server.hold), (release) =>
            Effect.sync(release),
          );
          const threadId = yield* Effect.tryPromise({
            try: () => openThread(connection, session, model, toolkit),
            catch: AgentTurnFailed.from,
          });
          const effort = yield* Effect.tryPromise({
            try: () => effortOf(connection, model),
            catch: AgentTurnFailed.from,
          });
          Queue.offerUnsafe(queue, { _tag: "SessionOpened", session: threadId });
          let turnId: string | undefined;
          let finished = false;

          const fail = (message: string) => {
            finished = true;
            Queue.failCauseUnsafe(queue, Cause.fail(new AgentTurnFailed({ message })));
          };

          const onNotification = (notification: Inbound) => {
            const { method, params } = notification;
            if (params.threadId !== threadId) return;
            const toolEvent = toolEventOf(notification);
            if (toolEvent) {
              Queue.offerUnsafe(queue, toolEvent);
            } else if (method === "item/agentMessage/delta") {
              Queue.offerUnsafe(queue, { _tag: "TextAppended", text: String(params["delta"]) });
            } else if (method === "item/reasoning/summaryPartAdded") {
              Queue.offerUnsafe(queue, { _tag: "ThinkingStarted" });
            } else if (method === "item/reasoning/summaryTextDelta") {
              Queue.offerUnsafe(queue, { _tag: "ThinkingAppended", text: String(params["delta"]) });
            } else if (method === "error" && params["willRetry"] === false) {
              fail((params["error"] as { message: string }).message);
            } else if (method === "turn/completed") {
              const { turn } = params as unknown as TurnCompleted;
              if (turn.status !== "completed") return fail(turn.error?.message ?? "Codex could not reply.");
              finished = true;
              Queue.endUnsafe(queue);
            }
          };

          yield* Effect.acquireRelease(
            Effect.sync(() => [
              connection.server.listen(onNotification),
              connection.server.answer(answerToolCalls(threadId, toolkit)),
            ]),
            (subscriptions) =>
              Effect.sync(() => {
                for (const unsubscribe of subscriptions) unsubscribe();
                if (!finished && turnId !== undefined) {
                  void connection.server.request("turn/interrupt", { threadId, turnId }).catch(() => {});
                }
              }),
          );
          yield* Effect.tryPromise({
            try: () =>
              connection.server.request<{ turn: { id: string } }>("turn/start", {
                threadId,
                input: [{ type: "text", text: prompt, text_elements: [] }],
                model: model.model,
                effort,
                summary: "concise",
                disabledPluginIds: connection.plugins,
              }),
            catch: AgentTurnFailed.from,
          }).pipe(
            Effect.map((started) => {
              turnId = started.turn.id;
            }),
            Effect.uninterruptible,
          );
        }),
      ),
  };
};
