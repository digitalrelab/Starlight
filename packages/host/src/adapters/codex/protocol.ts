import { Effect, Option, Schema } from "effect";

const UNREADABLE = "Codex sent a message Starlight can't read.";

const reader = <S extends Schema.ConstraintDecoder<unknown>>(schema: S) => {
  const decode = Schema.decodeUnknownOption(schema);
  return (input: unknown) => Option.getOrUndefined(decode(input));
};

const nullable = <S extends Schema.Constraint>(schema: S) =>
  Schema.NullOr(schema).pipe(Schema.withDecodingDefaultKey(Effect.succeed(null)));

const Settings = nullable(Schema.Record(Schema.String, Schema.Unknown));

const Model = Schema.Struct({
  model: Schema.String,
  displayName: Schema.String,
  hidden: Schema.Boolean,
  supportedReasoningEfforts: Schema.Array(Schema.Struct({ reasoningEffort: Schema.String })),
  defaultReasoningEffort: Schema.String,
  upgrade: nullable(Schema.String),
});
export type Model = typeof Model.Type;

const RateWindow = Schema.Struct({
  usedPercent: Schema.Number,
  windowDurationMins: nullable(Schema.Number),
  resetsAt: nullable(Schema.Number),
});

const RateLimit = Schema.Struct({
  limitId: nullable(Schema.String),
  limitName: nullable(Schema.String),
  primary: nullable(RateWindow),
  secondary: nullable(RateWindow),
});
export type RateLimit = typeof RateLimit.Type;

const RateLimits = Schema.Struct({
  rateLimits: RateLimit,
  rateLimitsByLimitId: nullable(Schema.Record(Schema.String, RateLimit)),
  rateLimitResetCredits: nullable(Schema.Struct({ availableCount: Schema.Number })),
});
export type RateLimits = typeof RateLimits.Type;

const Identified = Schema.Struct({ id: Schema.String });

const RequestId = Schema.Union([Schema.Number, Schema.String]);
export type RequestId = typeof RequestId.Type;

const OpenedThread = Schema.Struct({
  thread: Identified,
  activePermissionProfile: nullable(Identified),
});

const ThreadPage = Schema.Struct({
  data: Schema.Array(Identified),
  nextCursor: nullable(Schema.String),
});

const TurnPage = Schema.Struct({
  data: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      status: Schema.String,
      items: Schema.Array(Schema.Struct({ type: Schema.String, clientId: nullable(Schema.String) })),
    }),
  ),
  nextCursor: nullable(Schema.String),
});

const replies = {
  initialize: Schema.Struct({ userAgent: Schema.String, codexHome: Schema.String }),
  "config/read": Schema.Struct({
    config: Schema.Struct({ mcp_servers: Settings, plugins: Settings }),
  }),
  "model/list": Schema.Struct({ data: Schema.Array(Model), nextCursor: nullable(Schema.String) }),
  "account/read": Schema.Struct({
    account: Schema.NullOr(
      Schema.Struct({
        type: Schema.String,
        email: nullable(Schema.String),
        planType: nullable(Schema.String),
      }),
    ),
  }),
  "account/rateLimits/read": RateLimits,
  "thread/start": OpenedThread,
  "thread/resume": OpenedThread,
  "thread/unsubscribe": Schema.Unknown,
  "thread/read": Schema.Unknown,
  "thread/list": ThreadPage,
  "thread/delete": Schema.Unknown,
  "thread/turns/list": TurnPage,
  "thread/revert": Schema.Unknown,
  "thread/sample": Schema.Struct({ text: nullable(Schema.String) }),
  "thread/sample/cancel": Schema.Unknown,
  "turn/start": Schema.Struct({ turn: Identified }),
  "turn/steer": Schema.Unknown,
  "turn/interrupt": Schema.Unknown,
  "thread/compact/start": Schema.Unknown,
  "thread/backgroundTerminals/clean": Schema.Unknown,
};

export type Method = keyof typeof replies;
export type Reply<M extends Method> = (typeof replies)[M]["Type"];

export const readReply = <M extends Method>(method: M, result: unknown): Reply<M> => {
  const reply = Schema.decodeUnknownOption(replies[method])(result);
  if (Option.isNone(reply)) throw new Error(UNREADABLE);
  return reply.value;
};

const INVALID_REQUEST = -32600;

const Failure = Schema.Struct({
  code: Schema.optionalKey(Schema.Number),
  message: Schema.String,
  codexErrorInfo: Schema.optionalKey(Schema.Unknown),
});
export type Failure = typeof Failure.Type;

const decodeFailure = reader(Failure);

export class RequestRefused extends Error {}

export const readFailure = (error: unknown) => {
  const { code, message } = decodeFailure(error) ?? { message: UNREADABLE };
  return code === INVALID_REQUEST ? new RequestRefused(message) : new Error(message);
};

const notification = <const M extends string, const F extends Schema.Struct.Fields>(method: M, params: F) =>
  Schema.Struct({
    method: Schema.Literal(method),
    params: Schema.Struct({
      threadId: Schema.String,
      turnId: Schema.optionalKey(Schema.String),
      ...params,
    }),
  });

const item = <const T extends string, const F extends Schema.Struct.Fields>(type: T, fields: F) =>
  Schema.Struct({ type: Schema.Literal(type), id: Schema.String, ...fields });

const FileChange = Schema.Struct({
  path: Schema.String,
  kind: Schema.Struct({ type: Schema.String, move_path: nullable(Schema.String) }),
  diff: Schema.String,
});
export type FileChange = typeof FileChange.Type;

const WebSearchAction = Schema.Struct({
  query: nullable(Schema.String),
  queries: nullable(Schema.Array(Schema.String)),
  url: nullable(Schema.String),
});
export type WebSearchAction = typeof WebSearchAction.Type;

const SubagentActivity = item("subAgentActivity", {
  kind: Schema.String,
  agentThreadId: Schema.String,
  agentPath: Schema.String,
});
export type SubagentActivity = typeof SubagentActivity.Type;

const Known = Schema.Union([
  notification("turn/started", { turn: Identified }),
  notification("item/agentMessage/delta", { delta: Schema.String }),
  notification("item/reasoning/summaryPartAdded", { summaryIndex: Schema.Number }),
  notification("item/reasoning/summaryTextDelta", { delta: Schema.String }),
  notification("item/started", {
    item: Schema.Union([
      item("agentMessage", {}),
      item("dynamicToolCall", { tool: Schema.String, arguments: Schema.Unknown }),
      item("commandExecution", { command: Schema.String, cwd: Schema.String }),
      item("fileChange", { changes: Schema.Array(FileChange) }),
      item("imageGeneration", {}),
      item("reasoning", {}),
      item("webSearch", {}),
      item("contextCompaction", {}),
      item("userMessage", { clientId: nullable(Schema.String) }),
      SubagentActivity,
    ]),
  }),
  notification("item/completed", {
    item: Schema.Union([
      item("agentMessage", { text: Schema.String, phase: nullable(Schema.String) }),
      item("dynamicToolCall", {
        status: Schema.String,
        success: nullable(Schema.Boolean),
        contentItems: nullable(Schema.Array(Schema.Struct({ text: Schema.optionalKey(Schema.String) }))),
      }),
      item("commandExecution", {
        status: Schema.String,
        exitCode: nullable(Schema.Number),
        aggregatedOutput: nullable(Schema.String),
      }),
      item("fileChange", { status: Schema.String, changes: Schema.Array(FileChange) }),
      item("imageGeneration", {
        result: nullable(Schema.String),
        failure: nullable(Schema.Struct({ type: Schema.String })),
      }),
      item("webSearch", { action: nullable(WebSearchAction) }),
      item("contextCompaction", {}),
      item("reasoning", {}),
      item("collabAgentToolCall", {}),
    ]),
  }),
  notification("thread/tokenUsage/updated", {
    tokenUsage: Schema.Struct({
      last: Schema.Struct({ totalTokens: Schema.Number }),
      modelContextWindow: nullable(Schema.Number),
    }),
  }),
  notification("serverRequest/resolved", { requestId: RequestId }),
  notification("error", { willRetry: Schema.Boolean, error: Failure }),
  notification("turn/completed", {
    turn: Schema.Struct({
      id: Schema.optionalKey(Schema.String),
      status: Schema.String,
      error: nullable(Failure),
    }),
  }),
]);

const REQUIRED: ReadonlySet<string> = new Set<(typeof Known.Type)["method"]>([
  "item/agentMessage/delta",
  "error",
  "turn/completed",
]);

interface Origin {
  readonly threadId?: string | undefined;
  readonly turnId?: string | undefined;
}

interface Fault {
  readonly method: "fault";
  readonly params: Origin & { readonly message: string };
}

export type Notification = typeof Known.Type | Fault;

export const fault = (message: string, origin: Origin = {}): Fault => ({
  method: "fault",
  params: { ...origin, message },
});

const readKnown = reader(Known);
const readThread = reader(Schema.Struct({ threadId: Schema.String }));
const readTurn = reader(
  Schema.Union([Schema.Struct({ turnId: Schema.String }), Schema.Struct({ turn: Identified })]),
);

export const hasOverflowed = (error: Failure | null) => error?.codexErrorInfo === "contextWindowExceeded";

export const failureOf = ({ error }: { readonly error: Failure | null }) =>
  error?.message ?? "Codex could not reply.";

export const turnIdOf = (params: Pick<Origin, "turnId"> & { readonly turn?: { readonly id?: string } }) =>
  params.turn?.id ?? params.turnId;

const originOf = (params: unknown): Origin => ({
  threadId: readThread(params)?.threadId,
  turnId: turnIdOf(readTurn(params) ?? {}),
});

export const readNotification = (method: string, params: unknown): Notification | undefined =>
  readKnown({ method, params }) ?? (REQUIRED.has(method) ? fault(UNREADABLE, originOf(params)) : undefined);

const ServerRequest = Schema.Union([
  Schema.Struct({
    method: Schema.Literal("item/tool/call"),
    params: Schema.Struct({
      threadId: Schema.String,
      callId: Schema.String,
      tool: Schema.String,
      arguments: Schema.Unknown,
    }),
  }),
  Schema.Struct({
    method: Schema.Literal("item/commandExecution/requestApproval"),
    params: Schema.Struct({
      threadId: Schema.String,
      itemId: Schema.String,
      kind: nullable(Schema.String),
      command: nullable(Schema.String),
      cwd: nullable(Schema.String),
    }),
  }),
  Schema.Struct({
    method: Schema.Literal("item/fileChange/requestApproval"),
    params: Schema.Struct({ threadId: Schema.String, itemId: Schema.String }),
  }),
  Schema.Struct({
    method: Schema.Literal("item/tool/requestUserInput"),
    params: Schema.Struct({
      threadId: Schema.String,
      itemId: Schema.String,
      questions: Schema.Array(
        Schema.Struct({
          id: Schema.String,
          header: Schema.String,
          question: Schema.String,
          options: nullable(
            Schema.Array(Schema.Struct({ label: Schema.String, description: Schema.String })),
          ),
        }),
      ),
    }),
  }),
]);
export type ServerRequest = typeof ServerRequest.Type;

export const readServerRequest = reader(ServerRequest);

export const closesRequest = (
  { method, params }: Notification,
  id: RequestId,
  request: ServerRequest,
): boolean => {
  if (method === "serverRequest/resolved") return params.requestId === id;
  return (
    method === "item/completed" &&
    request.method === "item/tool/call" &&
    params.threadId === request.params.threadId &&
    params.item.id === request.params.callId
  );
};

export const readMessage = reader(
  Schema.fromJsonString(
    Schema.Struct({
      id: Schema.optionalKey(RequestId),
      method: Schema.optionalKey(Schema.String),
      params: Schema.optionalKey(Schema.Unknown),
      result: Schema.optionalKey(Schema.Unknown),
      error: Schema.optionalKey(Schema.Unknown),
    }),
  ),
);
