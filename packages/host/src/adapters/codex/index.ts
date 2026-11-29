import { rm } from "node:fs/promises";
import { join } from "node:path";
import { type AgentModel, type ModelChoice, ModelId } from "@starlight/contracts";
import {
  type AgentProviderDriver,
  type AgentToolkit,
  type AgentTurnEvent,
  AgentTurnFailed,
} from "@starlight/core";
import { Cause, Effect, Option, Queue, Schema, Stream } from "effect";
import { AGENT_INSTRUCTIONS, capitalized, effortLabel, readStatus } from "#adapters/agent.ts";
import { COMMAND_TIMEOUT_MS } from "#adapters/command.ts";
import { asError } from "#adapters/error.ts";
import { makeSetup } from "#adapters/setup.ts";
import { isNewer } from "#adapters/version.ts";
import { type Connection, findExecutable, makeConnector, NO_FILE_ACCESS } from "./connection.ts";
import { type Model, type Notification, type Reply, turnIdOf } from "./protocol.ts";
import { answerToolCalls, threadTools } from "./tools.ts";
import { makeUsage } from "./usage.ts";

const decodeChannel = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Struct({ tag_name: Schema.String })),
);

const IMAGE_INSTRUCTIONS =
  "Starlight adds each image you generate to your reply, so don't embed, link to or say where you stored that generated image. In a project's chat, the user can save it to the project. This is only about images you generate: still embed the project's own images to show them.";

const UNBLOCKED = "Starlight couldn't block Codex's access to your files, so it didn't send your message.";

const IMAGE_LIMIT_REACHED = "You've reached your Codex image limit.";

const IMAGE_FAILED = "Codex couldn't generate this image.";

const THREAD_FOLDER = /^[\w-]+$/;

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

type FinishedItem = Extract<Notification, { readonly method: "item/completed" }>["params"]["item"];

const toolEventOf = ({
  id,
  status,
  success,
}: Extract<FinishedItem, { readonly type: "dynamicToolCall" }>): AgentTurnEvent => ({
  _tag: "ToolFinished",
  id,
  failed: status === "failed" || success === false,
});

const imageEventOf = ({
  id,
  result,
  failure,
}: Extract<FinishedItem, { readonly type: "imageGeneration" }>): AgentTurnEvent =>
  result
    ? { _tag: "ImageGenerated", id, content: Buffer.from(result, "base64") }
    : {
        _tag: "ImageFailed",
        id,
        message: failure?.type === "usageLimitExceeded" ? IMAGE_LIMIT_REACHED : IMAGE_FAILED,
      };

const removeGeneratedImages = async ({ home }: Connection, session: string) => {
  if (home === null || !THREAD_FOLDER.test(session)) return;
  await rm(join(home, "generated_images", session), { recursive: true, force: true });
};

export const makeCodexDriver = (workingDirectory: string): AgentProviderDriver => {
  const { connect, retire } = makeConnector(workingDirectory);

  const thread = (connection: Connection, model: ModelChoice) => ({
    model: model.model,
    cwd: workingDirectory,
    approvalPolicy: "never",
    config: connection.isolation,
    ...(connection.generatesImages
      ? { permissions: NO_FILE_ACCESS, baseInstructions: `${AGENT_INSTRUCTIONS} ${IMAGE_INSTRUCTIONS}` }
      : { sandbox: "read-only", baseInstructions: AGENT_INSTRUCTIONS }),
  });

  const openThread = async (
    connection: Connection,
    session: Option.Option<string>,
    model: ModelChoice,
    toolkit: Option.Option<AgentToolkit>,
  ) => {
    if (Option.isSome(session) && connection.threads.has(session.value)) return session.value;
    const params = thread(connection, model);
    const { thread: opened, activePermissionProfile } = await (Option.isSome(session)
      ? connection.server.request("thread/resume", {
          ...params,
          threadId: session.value,
          excludeTurns: true,
        })
      : connection.server.request("thread/start", { ...params, ...threadTools(toolkit) }));
    if (connection.generatesImages && activePermissionProfile?.id !== NO_FILE_ACCESS) {
      throw new Error(UNBLOCKED);
    }
    connection.threads.add(opened.id);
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
        connect().then((connection) => {
          connection.threads.delete(session);
          return connection.server
            .request("thread/delete", { threadId: session })
            .finally(() => removeGeneratedImages(connection, session));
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
                return offer(
                  item.type === "imageGeneration"
                    ? { _tag: "ImageStarted", id: item.id }
                    : { _tag: "ToolStarted", id: item.id, name: item.tool, input: item.arguments },
                );
              }
              case "item/completed": {
                const { item } = params;
                return offer(item.type === "imageGeneration" ? imageEventOf(item) : toolEventOf(item));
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
                environments: [],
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
