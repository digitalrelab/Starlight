import { type AgentAction, type AgentModel, type ModelChoice, ModelId } from "@starlight/contracts";
import {
  type AgentProviderDriver,
  type AgentToolkit,
  type AgentTurnEvent,
  AgentTurnFailed,
  type AgentWorkspace,
} from "@starlight/core";
import { Cause, Effect, Option, Queue, Schema, Stream } from "effect";
import { capitalized, effortLabel, instructionsFor, readStatus, setupKey } from "#adapters/agent.ts";
import { COMMAND_TIMEOUT_MS } from "#adapters/command.ts";
import { asError } from "#adapters/error.ts";
import { makeSetup } from "#adapters/setup.ts";
import { isNewer } from "#adapters/version.ts";
import { answerApprovals, commandAction, editAction } from "./actions.ts";
import { configFor, type Connection, findExecutable, makeConnector } from "./connection.ts";
import { type Model, type Notification, type Reply, turnIdOf } from "./protocol.ts";
import { answerToolCalls, threadTools } from "./tools.ts";
import { makeUsage } from "./usage.ts";

const decodeChannel = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ tag_name: Schema.String })),
);

const VERSIONED_SLUG = /^gpt-([\d.]+)-(.+)$/;

const lineOf = (slug: string) => {
  const match = VERSIONED_SLUG.exec(slug);
  return match?.[1] && match[2] ? { family: match[2], version: match[1] } : undefined;
};

const isLegacy = (model: Model, catalog: ReadonlyArray<Model>) => {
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

const catalogs = new WeakMap<Connection, Promise<ReadonlyArray<Model>>>();

const listModels = (connection: Connection) => {
  const known = catalogs.get(connection);
  if (known) return known;
  const catalog = fetchModels(connection);
  catalogs.set(connection, catalog);
  void catalog.catch(() => catalogs.delete(connection));
  return catalog;
};

const fetchModels = async ({ server }: Connection) => {
  const models: Array<Model> = [];
  let cursor: string | null = null;
  do {
    const page: Reply<"model/list"> = await server.request("model/list", { cursor });
    models.push(...page.data);
    cursor = page.nextCursor;
  } while (cursor !== null);
  return models.filter((model) => !model.hidden);
};

const READ_ONLY = { type: "readOnly", networkAccess: false };
const UNRESTRICTED = { type: "dangerFullAccess" };

const environmentsFor = Option.match({
  onNone: () => [],
  onSome: ({ directory, folders }: AgentWorkspace) => [
    { environmentId: "local", cwd: directory, runtimeWorkspaceRoots: folders },
  ],
});

export const makeCodexDriver = (workingDirectory: string): AgentProviderDriver => {
  const { connect, retire } = makeConnector(workingDirectory);

  const permissionsFor = Option.match({
    onNone: () => ({
      cwd: workingDirectory,
      runtimeWorkspaceRoots: [workingDirectory],
      approvalPolicy: "never",
      sandboxPolicy: READ_ONLY,
    }),
    onSome: ({ directory, folders, unrestricted }: AgentWorkspace) => ({
      cwd: directory,
      runtimeWorkspaceRoots: folders,
      approvalPolicy: "untrusted",
      sandboxPolicy: unrestricted ? UNRESTRICTED : READ_ONLY,
    }),
  });

  const openThread = async (
    connection: Connection,
    session: Option.Option<string>,
    model: ModelChoice,
    toolkit: Option.Option<AgentToolkit>,
    workspace: Option.Option<AgentWorkspace>,
  ) => {
    const setup = setupKey(workspace);
    const loaded = Option.flatMapNullishOr(session, (id) => connection.threads.get(id));
    if (Option.isSome(session) && Option.isSome(loaded)) {
      if (loaded.value === setup) return session.value;
      connection.threads.delete(session.value);
      await connection.server.request("thread/unsubscribe", { threadId: session.value });
    }
    const { cwd, runtimeWorkspaceRoots, approvalPolicy } = permissionsFor(workspace);
    const { dynamicTools, ...instructions } = threadTools(toolkit);
    const params = {
      model: model.model,
      cwd,
      runtimeWorkspaceRoots,
      approvalPolicy,
      sandbox: "read-only",
      baseInstructions: instructionsFor(workspace),
      ...instructions,
      config: configFor(connection, workspace),
    };
    const { thread: opened } = await (Option.isSome(session)
      ? connection.server.request("thread/resume", {
          ...params,
          threadId: session.value,
          excludeTurns: true,
        })
      : connection.server.request("thread/start", { ...params, dynamicTools }));
    connection.threads.set(opened.id, setup);
    return opened.id;
  };

  const effortOf = async (connection: Connection, model: ModelChoice) =>
    model.effort ??
    (await listModels(connection)).find((candidate) => candidate.model === model.model)
      ?.defaultReasoningEffort;

  const status = readStatus({
    name: "Codex",
    findExecutable,
    account: () =>
      Effect.tryPromise({
        try: () => connect().then(({ server }) => server.request("account/read", {})),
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
      Effect.timeout(COMMAND_TIMEOUT_MS),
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
    respond: ({ prompt, session, model, toolkit, workspace }) =>
      Stream.callback<AgentTurnEvent, AgentTurnFailed>((queue) =>
        Effect.gen(function* () {
          const connection = yield* Effect.tryPromise({ try: connect, catch: AgentTurnFailed.from });
          yield* Effect.acquireRelease(Effect.sync(connection.server.hold), (release) =>
            Effect.sync(release),
          );
          const threadId = yield* Effect.tryPromise({
            try: () => openThread(connection, session, model, toolkit, workspace),
            catch: AgentTurnFailed.from,
          });
          const effort = yield* Effect.tryPromise({
            try: () => effortOf(connection, model),
            catch: AgentTurnFailed.from,
          });
          const edits = new Map<string, AgentAction>();
          let turnId: string | undefined;
          let finished = false;

          const offer = (event: AgentTurnEvent) => Queue.offerUnsafe(queue, event);
          const fail = (message: string) =>
            Queue.failCauseUnsafe(queue, Cause.fail(new AgentTurnFailed({ message })));

          offer({ _tag: "SessionOpened", session: threadId });

          const onNotification = ({ method, params }: Notification) => {
            if (params.threadId !== undefined && params.threadId !== threadId) return;
            const source = turnIdOf(params);
            if (source !== undefined && connection.endedTurns.has(source)) return;
            switch (method) {
              case "item/agentMessage/delta":
                return offer({ _tag: "TextAppended", text: params.delta });
              case "item/reasoning/summaryPartAdded":
                return offer({ _tag: "ThinkingStarted" });
              case "item/reasoning/summaryTextDelta":
                return offer({ _tag: "ThinkingAppended", text: params.delta });
              case "item/started": {
                const { item } = params;
                if (item.type === "dynamicToolCall")
                  return offer({ _tag: "ToolStarted", id: item.id, name: item.tool, input: item.arguments });
                const action =
                  item.type === "fileChange"
                    ? editAction(item.changes)
                    : commandAction(item.command, item.cwd);
                if (item.type === "fileChange") edits.set(item.id, action);
                return offer({ _tag: "ActionStarted", id: item.id, action });
              }
              case "item/completed": {
                const { item } = params;
                const failed =
                  item.status !== "completed" || (item.type === "dynamicToolCall" && item.success === false);
                return offer({ _tag: "ToolFinished", id: item.id, failed });
              }
              case "error":
                if (params.willRetry) return;
                finished = true;
                return fail(params.error.message);
              case "turn/completed":
                finished = true;
                if (params.turn.status === "completed") return Queue.endUnsafe(queue);
                return fail(params.turn.error?.message ?? "Codex could not reply.");
              case "fault":
                return fail(params.message);
            }
          };

          yield* Effect.acquireRelease(
            Effect.sync(() => [
              connection.server.listen(onNotification),
              connection.server.answer(answerToolCalls(threadId, toolkit)),
              connection.server.answer(answerApprovals(threadId, workspace, edits)),
            ]),
            (subscriptions) =>
              Effect.sync(() => {
                for (const unsubscribe of subscriptions) unsubscribe();
                if (turnId === undefined) return;
                connection.endedTurns.add(turnId);
                if (!finished) {
                  void connection.server.request("turn/interrupt", { threadId, turnId }).catch(() => {});
                }
              }),
          );
          yield* Effect.tryPromise({
            try: () =>
              connection.server.request("turn/start", {
                threadId,
                input: [{ type: "text", text: prompt, text_elements: [] }],
                model: model.model,
                effort,
                summary: "concise",
                ...permissionsFor(workspace),
                environments: environmentsFor(workspace),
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
