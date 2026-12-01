import { type AgentAction, type AgentModel, type ModelChoice, ModelId } from "@starlight/contracts";
import {
  type AgentContent,
  AgentCutFailed,
  type AgentMessage,
  type AgentProviderDriver,
  type AgentSessionInput,
  type AgentToolkit,
  type AgentTurnEvent,
  AgentTurnFailed,
  continuationOf,
} from "@starlight/core";
import { Cause, Effect, Option, Queue, Schema, Stream } from "effect";
import { capitalized, effortLabel, readStatus } from "#adapters/agent.ts";
import { COMMAND_TIMEOUT_MS } from "#adapters/command.ts";
import { asError, attempt } from "#adapters/error.ts";
import { makeSetup } from "#adapters/setup.ts";
import { isNewer } from "#adapters/version.ts";
import { answerApprovals } from "./actions.ts";
import { baseInstructionsFor } from "./base-instructions.ts";
import { detailsOf } from "./catalog.ts";
import { type Connection, findExecutable, makeConnector, perConnection } from "./connection.ts";
import { inputOf } from "./content.ts";
import { trackContext } from "./context.ts";
import { cutThread } from "./cut-thread.ts";
import { type FollowedTurn, followTurn, stopTurn } from "./follow-turn.ts";
import { makeGenerate } from "./generate.ts";
import { finishedEventOf, startedEventOf } from "./items.ts";
import { ensureProfile, type Permissions, permissionsFor } from "./permissions.ts";
import {
  type Failure,
  failureOf,
  hasOverflowed,
  type Model,
  type Notification,
  type Reply,
  RequestRefused,
  turnIdOf,
} from "./protocol.ts";
import { removeSubagents, removeThread } from "./remove-thread.ts";
import { type Subagents, trackSubagents } from "./subagents.ts";
import { answerToolCalls, dynamicToolsOf } from "./tools.ts";
import { makeUsage } from "./usage.ts";

const decodeChannel = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ tag_name: Schema.String })),
);

const NOT_COMPACTED = "Codex couldn't compact the context.";

const NOT_RECOVERED = "Codex ran out of context and couldn't compact it.";

const MAX_CONTINUATIONS = 5;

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

const startCompaction = ({ server }: Connection, threadId: string) => {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  const unsubscribe = server.listen(({ method, params }) => {
    if (params.threadId !== undefined && params.threadId !== threadId) return;
    if (method === "turn/started") resolve(params.turn.id);
    if (method === "fault") reject(new Error(params.message));
  });
  server.request("thread/compact/start", { threadId }).catch(reject);
  return promise.finally(unsubscribe);
};

const stopAll = async (
  { server }: Connection,
  threadId: string,
  turn: FollowedTurn | undefined,
  subagents?: Subagents,
) => {
  const release = server.hold();
  try {
    if (turn) await stopTurn(server, threadId, turn);
    await subagents?.stop();
  } finally {
    subagents?.close();
    release();
  }
};

export const makeCodexDriver = (workingDirectory: string): AgentProviderDriver => {
  const { connect, connectTo, assign, unassign, ensureStopped, trackStopping, retire } =
    makeConnector(workingDirectory);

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
      await removeSubagents(connection, session.value);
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
    assign(opened.thread.id, connection);
    connection.threads.set(opened.thread.id, setup);
    return opened.thread.id;
  };

  const effortOf = async (connection: Connection, model: ModelChoice) =>
    model.effort ??
    (await listModels(connection)).find((candidate) => candidate.model === model.model)
      ?.defaultReasoningEffort;

  const openSession = Effect.fnUntraced(function* ({
    session,
    model,
    toolkit,
    workspace,
  }: AgentSessionInput) {
    const connection = yield* Effect.tryPromise({
      try: () => (Option.isSome(session) ? connectTo(session.value) : connect()),
      catch: AgentTurnFailed.from,
    });
    yield* Effect.acquireRelease(Effect.sync(connection.server.hold), (release) => Effect.sync(release));
    const details = Option.isSome(workspace) ? yield* detailsOf(connection, model.model) : Option.none();
    const delegates = Option.exists(details, ({ canDelegate }) => canDelegate);
    const permissions = permissionsFor(connection, workingDirectory, workspace, delegates);
    const codingPrompt = Option.map(details, (known) => known.codingPrompt);
    const baseInstructions = baseInstructionsFor(workspace, codingPrompt, delegates);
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
    return { connection, permissions, threadId, effort };
  });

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
    release: (session) => attempt(() => ensureStopped(session)),
    forget: (session) =>
      attempt(async () => {
        const connection = await connectTo(session);
        connection.threads.delete(session);
        await removeThread(connection, session);
        unassign(session);
      }),
    cut: (session, turns) =>
      Effect.tryPromise({
        try: async () => {
          const connection = await connectTo(session);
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
    respond: ({ turnId: promptId, prompt, nextSteer, ...input }) =>
      Stream.callback<AgentTurnEvent, AgentTurnFailed>((queue) =>
        Effect.gen(function* () {
          const { toolkit, workspace, model } = input;
          const { connection, permissions, threadId, effort } = yield* openSession(input);
          const edits = new Map<string, AgentAction>();
          const steers = new Map<string, ReadonlyArray<AgentContent>>();
          const request = [...prompt];
          let current: FollowedTurn | undefined;
          let steerable = Promise.withResolvers<string>();
          let recovery: "none" | "needed" | "compacting" | "compacted" | "done" = "none";
          let status: "working" | "waiting" | "ended" = "working";
          let continuations = 0;
          let hasOpening = true;
          let openingId: string | undefined;

          const isWaiting = () => status === "waiting";
          const offer = (event: AgentTurnEvent) => Queue.offerUnsafe(queue, event);
          const fail = (message: string, contextFull = false) =>
            Queue.failCauseUnsafe(queue, Cause.fail(new AgentTurnFailed({ message, contextFull })));

          const startTurn = (input: ReadonlyArray<AgentContent>, messageId?: string) => {
            status = "working";
            hasOpening = input.length > 0;
            openingId = messageId;
            const starting = connection.server
              .request("turn/start", {
                threadId,
                clientUserMessageId: promptId,
                input: input.map(inputOf),
                model: model.model,
                effort,
                summary: "concise",
                ...permissions.turn,
                disabledPluginIds: connection.plugins,
              })
              .then(({ turn }) => turn.id);
            current = followTurn(connection.server, starting);
            starting.then(steerable.resolve, () => {});
            return starting;
          };

          const restart = (input: ReadonlyArray<AgentContent>, messageId?: string) =>
            startTurn(input, messageId).catch((cause) => fail(asError(cause).message));

          const noticeOverflow = (error: Failure | null) => {
            if (recovery === "none" && hasOverflowed(error)) {
              recovery = "needed";
              steerable = Promise.withResolvers();
            }
            return recovery === "needed";
          };

          const compact = () => {
            recovery = "compacting";
            Effect.runFork(Effect.logWarning("Codex's context overflowed"));
            const starting = startCompaction(connection, threadId);
            current = followTurn(connection.server, starting);
            starting.catch((cause) => fail(asError(cause).message, cause instanceof RequestRefused));
          };

          const onContext = trackContext(input.context, offer);

          offer({ _tag: "SessionOpened", session: threadId });

          const settle = () => {
            if (continuations < MAX_CONTINUATIONS) {
              if (subagents.areRunning()) {
                status = "waiting";
                return;
              }
              if (subagents.hasUnreadReports()) {
                subagents.markReportsRead();
                continuations++;
                steerable = Promise.withResolvers();
                return void restart([]);
              }
            }
            status = "ended";
            Queue.endUnsafe(queue);
          };

          const subagents = trackSubagents(connection.server, threadId, offer, () => {
            if (isWaiting()) settle();
          });

          const steer = async ({ id, content }: AgentMessage) => {
            steers.set(id, content);
            while (!isWaiting()) {
              const target = steerable;
              const expectedTurnId = await target.promise;
              if (steerable !== target) continue;
              const opens = !hasOpening;
              if (opens) {
                hasOpening = true;
                openingId = id;
              }
              try {
                await connection.server.request("turn/steer", {
                  threadId,
                  expectedTurnId,
                  clientUserMessageId: opens ? promptId : id,
                  input: content.map(inputOf),
                });
                return;
              } catch (error) {
                if (isWaiting() || steerable !== target) continue;
                if (opens) hasOpening = false;
                throw error;
              }
            }
            steerable = Promise.withResolvers();
            await restart(content, id);
          };

          const offerStep = ({ method, params }: Notification) => {
            if (method === "item/completed") {
              const event = finishedEventOf(params.item);
              if (event) offer(event);
            }
            if (method !== "item/started") return;
            const step = subagents.stepOf(params.threadId, params.item.id);
            const event = step && startedEventOf(params.item, step);
            if (!event) return;
            if (params.item.type === "fileChange" && event._tag === "ActionStarted")
              edits.set(event.id, event.action);
            offer(event);
            offer({ _tag: "ToolRunning", id: step.id });
          };

          const onNotification = (notification: Notification) => {
            const { method, params } = notification;
            if (params.threadId !== undefined && params.threadId !== threadId) {
              if (!subagents.owns(params.threadId)) return;
              return method === "fault" ? fail(params.message) : offerStep(notification);
            }
            const source = turnIdOf(params);
            if (source !== undefined && connection.endedTurns.has(source)) return;
            onContext(notification);
            switch (method) {
              case "item/agentMessage/delta":
                return offer({ _tag: "TextAppended", text: params.delta });
              case "item/reasoning/summaryPartAdded":
                if (params.summaryIndex > 0) offer({ _tag: "ThinkingAppended", text: "\n\n" });
                return;
              case "item/reasoning/summaryTextDelta":
                return offer({ _tag: "ThinkingAppended", text: params.delta });
              case "item/started": {
                const { item } = params;
                if (item.type === "agentMessage") return offer({ _tag: "TextStarted" });
                if (item.type === "reasoning") return offer({ _tag: "ThinkingStarted" });
                if (item.type !== "userMessage") return offerStep(notification);
                const opens = item.clientId === promptId;
                const receivedId = opens ? openingId : item.clientId;
                if (!receivedId) return;
                if (opens) openingId = undefined;
                else subagents.markReportsRead();
                continuations = 0;
                request.push(...(steers.get(receivedId) ?? []));
                return offer({ _tag: "MessageReceived", id: receivedId });
              }
              case "item/completed":
                if (params.item.type === "reasoning") return offer({ _tag: "ThinkingFinished" });
                if (params.item.type !== "contextCompaction") return offerStep(notification);
                if (recovery === "compacting") recovery = "compacted";
                return;
              case "error":
                if (params.willRetry || noticeOverflow(params.error)) return;
                status = "ended";
                return fail(params.error.message, hasOverflowed(params.error));
              case "turn/completed": {
                const { turn } = params;
                if (source !== undefined) connection.endedTurns.add(source);
                if (noticeOverflow(turn.error)) return compact();
                if (turn.status === "completed" && recovery === "compacted") {
                  recovery = "done";
                  return void restart(continuationOf(request));
                }
                if (turn.status === "completed" && recovery !== "compacting") return settle();
                status = "ended";
                return turn.status === "completed"
                  ? fail(NOT_RECOVERED, true)
                  : fail(failureOf(turn), hasOverflowed(turn.error));
              }
              case "fault":
                return fail(params.message);
            }
          };

          yield* Effect.acquireRelease(
            Effect.sync(() => [
              connection.server.listen(onNotification),
              connection.server.answer(answerToolCalls(subagents.stepOf, toolkit)),
              connection.server.answer(answerApprovals(subagents.stepOf, workspace, edits)),
            ]),
            (subscriptions) =>
              Effect.sync(() => {
                for (const unsubscribe of subscriptions) unsubscribe();
                current?.id.then((turnId) => connection.endedTurns.add(turnId)).catch(() => {});
                const turn = status === "working" ? current : undefined;
                status = "ended";
                if (!turn && !subagents.areRunning()) return subagents.close();
                trackStopping(connection, threadId, stopAll(connection, threadId, turn, subagents));
              }),
          );
          yield* Effect.tryPromise({ try: () => startTurn(prompt), catch: AgentTurnFailed.from });
          yield* nextSteer.pipe(
            Effect.flatMap((message) =>
              Effect.ignore(
                Effect.tryPromise(() => steer(message)),
                { log: true },
              ),
            ),
            Effect.forever,
            Effect.forkScoped,
          );
        }),
      ),
    compact: (input) =>
      Stream.callback<AgentTurnEvent, AgentTurnFailed>((queue) =>
        Effect.gen(function* () {
          const { connection, threadId } = yield* openSession(input);
          const { server, endedTurns } = connection;
          const onContext = trackContext(input.context, (event) => Queue.offerUnsafe(queue, event));
          let compacted = false;
          let ended = false;

          const fail = (message: string, contextFull = false) => {
            ended = true;
            Queue.failCauseUnsafe(queue, Cause.fail(new AgentTurnFailed({ message, contextFull })));
          };

          const onNotification = (notification: Notification) => {
            const { method, params } = notification;
            if (params.threadId !== undefined && params.threadId !== threadId) return;
            const source = turnIdOf(params);
            if (source !== undefined && endedTurns.has(source)) return;
            onContext(notification);
            switch (method) {
              case "item/completed":
                if (params.item.type === "contextCompaction") compacted = true;
                return;
              case "error":
                if (params.willRetry) return;
                return fail(params.error.message, hasOverflowed(params.error));
              case "turn/completed": {
                const { error } = params.turn;
                if (!compacted) return fail(error?.message ?? NOT_COMPACTED, hasOverflowed(error));
                ended = true;
                return Queue.endUnsafe(queue);
              }
              case "fault":
                return fail(params.message);
            }
          };

          yield* Effect.acquireRelease(
            Effect.sync(() => {
              const unsubscribe = server.listen(onNotification);
              const starting = startCompaction(connection, threadId);
              starting.catch((cause) => fail(asError(cause).message));
              return { unsubscribe, turn: followTurn(server, starting) };
            }),
            ({ unsubscribe, turn }) =>
              Effect.sync(() => {
                unsubscribe();
                turn.id.then((turnId) => endedTurns.add(turnId)).catch(() => {});
                if (!ended) trackStopping(connection, threadId, stopAll(connection, threadId, turn));
              }),
          );
        }),
      ),
  };
};
