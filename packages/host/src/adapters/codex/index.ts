import { join } from "node:path";
import { type AgentAction, type AgentModel, type ModelChoice, ModelId } from "@starlight/contracts";
import {
  AgentCutFailed,
  type AgentProviderDriver,
  type AgentToolkit,
  type AgentTurnEvent,
  AgentTurnFailed,
} from "@starlight/core";
import { Cause, Effect, Option, Queue, Schema, Stream } from "effect";
import { capitalized, effortLabel, readStatus } from "#adapters/agent.ts";
import { COMMAND_TIMEOUT_MS } from "#adapters/command.ts";
import { asError } from "#adapters/error.ts";
import { removeSessionData } from "#adapters/session-data.ts";
import { makeSetup } from "#adapters/setup.ts";
import { isNewer } from "#adapters/version.ts";
import { answerApprovals, commandAction, editAction, editsOf, webLookupOf } from "./actions.ts";
import { baseInstructionsFor } from "./base-instructions.ts";
import { type Connection, findExecutable, makeConnector, perConnection } from "./connection.ts";
import { inputOf } from "./content.ts";
import { cutThread } from "./cut-thread.ts";
import { type FollowedTurn, followTurn } from "./follow-turn.ts";
import { makeGenerate } from "./generate.ts";
import { ensureProfile, type Permissions, permissionsFor } from "./permissions.ts";
import {
  failureOf,
  type Model,
  type Notification,
  type Reply,
  RequestRefused,
  turnIdOf,
} from "./protocol.ts";
import { answerToolCalls, dynamicToolsOf } from "./tools.ts";
import { makeUsage } from "./usage.ts";

const decodeChannel = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ tag_name: Schema.String })),
);

const IMAGE_LIMIT_REACHED = "You've reached your Codex image limit.";

const IMAGE_FAILED = "Codex couldn't generate this image.";

const LIGHT_FAMILY = "luna";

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

const listModels = perConnection(async ({ server }) => {
  const models: Array<Model> = [];
  let cursor: string | null = null;
  do {
    const page: Reply<"model/list"> = await server.request("model/list", { cursor });
    models.push(...page.data);
    cursor = page.nextCursor;
  } while (cursor !== null);
  return models.filter((model) => !model.hidden);
});

type FinishedItem = Exclude<
  Extract<Notification, { readonly method: "item/completed" }>["params"]["item"],
  { readonly type: "agentMessage" }
>;

const finishedEventOf = (item: FinishedItem): AgentTurnEvent => {
  const { id } = item;
  if (item.type === "webSearch") {
    return { _tag: "WebLookupFinished", id, lookup: webLookupOf(item.action) };
  }
  if (item.type !== "imageGeneration") {
    const refused = item.type === "dynamicToolCall" && item.success === false;
    const failed = item.status !== "completed" || refused;
    const edits = item.type === "fileChange" && !failed ? editsOf(item.changes) : [];
    return { _tag: "ToolFinished", id, failed, edits };
  }
  if (item.result) return { _tag: "ImageGenerated", id, content: Buffer.from(item.result, "base64") };
  const limited = item.failure?.type === "usageLimitExceeded";
  return { _tag: "ImageFailed", id, message: limited ? IMAGE_LIMIT_REACHED : IMAGE_FAILED };
};

const isThreadMissing = ({ server }: Connection, threadId: string) =>
  server.request("thread/read", { threadId, includeTurns: false }).then(
    () => false,
    (error: unknown) => error instanceof RequestRefused,
  );

const removeThread = async (connection: Connection, threadId: string) => {
  const { server, home } = connection;
  try {
    await server.request("thread/delete", { threadId });
  } catch (error) {
    if (!(await isThreadMissing(connection, threadId))) throw error;
  } finally {
    await removeSessionData(join(home, "generated_images"), threadId);
  }
};

const interrupt = async ({ server }: Connection, threadId: string, turn: FollowedTurn) => {
  const release = server.hold();
  try {
    const turnId = await turn.id.catch(() => undefined);
    if (turnId === undefined) return;
    await turn.started;
    await server.request("turn/interrupt", { threadId, turnId }).catch(() => {});
    await turn.ended;
    await server.request("thread/backgroundTerminals/clean", { threadId });
  } catch (error) {
    Effect.runFork(Effect.logWarning("Codex's running commands could not be stopped", error));
  } finally {
    release();
  }
};

const trackStopping = (
  { server, stopping }: Connection,
  threadId: string | undefined,
  work: Promise<unknown>,
) => {
  void server.stopIfStuck(work);
  if (threadId === undefined) return;
  const stopped = Promise.allSettled([work]).then(() => {
    if (stopping.get(threadId) === stopped) stopping.delete(threadId);
  });
  stopping.set(threadId, stopped);
};

export const makeCodexDriver = (workingDirectory: string): AgentProviderDriver => {
  const { connect, connectAfterStopping, whenStopped, retire } = makeConnector(workingDirectory);

  const openThread = async (
    connection: Connection,
    session: Option.Option<string>,
    model: ModelChoice,
    toolkit: AgentToolkit,
    { thread, profile, setup: permissionSetup }: Permissions,
    baseInstructions: string,
  ) => {
    const setup = JSON.stringify([permissionSetup, baseInstructions]);
    const loaded = Option.flatMapNullishOr(session, (id) => connection.threads.get(id));
    if (Option.isSome(session) && Option.isSome(loaded)) {
      if (loaded.value === setup) return session.value;
      connection.threads.delete(session.value);
      await connection.server.request("thread/unsubscribe", { threadId: session.value });
    }
    const params = { ...thread, model: model.model, baseInstructions };
    const opened = await (Option.isSome(session)
      ? connection.server.request("thread/resume", {
          ...params,
          threadId: session.value,
          excludeTurns: true,
        })
      : connection.server.request("thread/start", { ...params, dynamicTools: dynamicToolsOf(toolkit) }));
    ensureProfile(profile, opened);
    connection.threads.set(opened.thread.id, setup);
    return opened.thread.id;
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
          light: lineOf(model.model)?.family === LIGHT_FAMILY,
        })),
      ),
      Effect.orElseSucceed((): ReadonlyArray<AgentModel> => []),
    ),
    usage: makeUsage(connect),
    prepare: Effect.sync(() => void connect().catch(() => {})),
    release: (session) => Effect.promise(() => whenStopped(session)),
    forget: (session) =>
      Effect.tryPromise({
        try: async () => {
          const connection = await connectAfterStopping(session);
          connection.threads.delete(session);
          await removeThread(connection, session);
        },
        catch: asError,
      }),
    cut: (session, turns) =>
      Effect.tryPromise({
        try: async () => {
          const connection = await connectAfterStopping(session);
          const release = connection.server.hold();
          const lockedDown = permissionsFor(connection, workingDirectory, Option.none());
          const cutting = cutThread(connection, session, turns, lockedDown);
          void connection.server.stopIfStuck(cutting);
          return cutting.finally(release);
        },
        catch: (cause) =>
          cause instanceof AgentCutFailed
            ? cause
            : new AgentCutFailed({ message: asError(cause).message, outcome: "NotReached" }),
      }),
    canLimitReplies: false,
    generate: makeGenerate(connect, workingDirectory),
    respond: ({ turnId: promptId, prompt, session, model, toolkit, workspace, nextSteer }) =>
      Stream.callback<AgentTurnEvent, AgentTurnFailed>((queue) =>
        Effect.gen(function* () {
          const connection = yield* Effect.tryPromise({
            try: () => (Option.isSome(session) ? connectAfterStopping(session.value) : connect()),
            catch: AgentTurnFailed.from,
          });
          yield* Effect.acquireRelease(Effect.sync(connection.server.hold), (release) =>
            Effect.sync(release),
          );
          const permissions = permissionsFor(connection, workingDirectory, workspace);
          const baseInstructions = yield* baseInstructionsFor(connection, model.model, workspace);
          const preparing = Promise.all([
            openThread(connection, session, model, toolkit, permissions, baseInstructions),
            effortOf(connection, model),
          ]);
          const [threadId, effort] = yield* Effect.tryPromise({
            try: () => preparing,
            catch: AgentTurnFailed.from,
          }).pipe(
            Effect.onInterrupt(() =>
              Effect.sync(() => trackStopping(connection, Option.getOrUndefined(session), preparing)),
            ),
          );
          const edits = new Map<string, AgentAction>();
          let turn: FollowedTurn | undefined;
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
                switch (item.type) {
                  case "dynamicToolCall":
                    return offer({
                      _tag: "ToolStarted",
                      id: item.id,
                      name: item.tool,
                      input: item.arguments,
                    });
                  case "imageGeneration":
                    return offer({ _tag: "ImageStarted", id: item.id });
                  case "webSearch":
                    return offer({ _tag: "WebLookupStarted", id: item.id, lookup: webLookupOf(null) });
                  case "userMessage":
                    if (item.clientId !== null && item.clientId !== promptId)
                      offer({ _tag: "MessageReceived", id: item.clientId });
                    return;
                  case "commandExecution":
                    return offer({
                      _tag: "ActionStarted",
                      id: item.id,
                      action: commandAction(item.command, item.cwd),
                    });
                  case "fileChange": {
                    const action = editAction(item.changes);
                    edits.set(item.id, action);
                    return offer({ _tag: "ActionStarted", id: item.id, action });
                  }
                }
              }
              case "item/completed":
                if (params.item.type !== "agentMessage") offer(finishedEventOf(params.item));
                return;
              case "error":
                if (params.willRetry) return;
                finished = true;
                return fail(params.error.message);
              case "turn/completed":
                finished = true;
                if (params.turn.status === "completed") return Queue.endUnsafe(queue);
                return fail(failureOf(params.turn));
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
                if (!turn) return;
                turn.id.then((turnId) => connection.endedTurns.add(turnId)).catch(() => {});
                if (!finished) trackStopping(connection, threadId, interrupt(connection, threadId, turn));
              }),
          );
          const turnId = yield* Effect.tryPromise({
            try: () => {
              const starting = connection.server.request("turn/start", {
                threadId,
                clientUserMessageId: promptId,
                input: prompt.map(inputOf),
                model: model.model,
                effort,
                summary: "concise",
                ...permissions.turn,
                disabledPluginIds: connection.plugins,
              });
              turn = followTurn(
                connection.server,
                starting.then((started) => started.turn.id),
              );
              return turn.id;
            },
            catch: AgentTurnFailed.from,
          });
          yield* nextSteer.pipe(
            Effect.flatMap(({ id, content }) =>
              Effect.ignore(
                Effect.tryPromise(() =>
                  connection.server.request("turn/steer", {
                    threadId,
                    expectedTurnId: turnId,
                    clientUserMessageId: id,
                    input: content.map(inputOf),
                  }),
                ),
                { log: true },
              ),
            ),
            Effect.forever,
            Effect.forkScoped,
          );
        }),
      ),
  };
};
