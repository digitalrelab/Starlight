import { Effect, Option, Schema } from "effect";

export const UNREADABLE = "Codex sent a message Starlight can't read.";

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

const replies = {
  initialize: Schema.Unknown,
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
  "thread/start": Schema.Struct({ thread: Identified }),
  "thread/resume": Schema.Struct({ thread: Identified }),
  "thread/delete": Schema.Unknown,
  "turn/start": Schema.Struct({ turn: Identified }),
  "turn/interrupt": Schema.Unknown,
};

export type Method = keyof typeof replies;
export type Reply<M extends Method> = (typeof replies)[M]["Type"];

export const readReply = <M extends Method>(method: M, result: unknown): Reply<M> => {
  const reply = Schema.decodeUnknownOption(replies[method])(result);
  if (Option.isNone(reply)) throw new Error(UNREADABLE);
  return reply.value;
};

const Failure = Schema.Struct({ message: Schema.String });

const notification = <const M extends string, const F extends Schema.Struct.Fields>(method: M, params: F) =>
  Schema.Struct({
    method: Schema.Literal(method),
    params: Schema.Struct({ threadId: Schema.String, ...params }),
  });

const toolCall = <const F extends Schema.Struct.Fields>(fields: F) =>
  Schema.Struct({ type: Schema.Literal("dynamicToolCall"), id: Schema.String, ...fields });

const Notification = Schema.Union([
  notification("item/agentMessage/delta", { delta: Schema.String }),
  notification("item/reasoning/summaryPartAdded", {}),
  notification("item/reasoning/summaryTextDelta", { delta: Schema.String }),
  notification("item/started", {
    item: toolCall({ tool: Schema.String, arguments: Schema.Unknown }),
  }),
  notification("item/completed", {
    item: toolCall({ status: Schema.String, success: nullable(Schema.Boolean) }),
  }),
  notification("error", { willRetry: Schema.Boolean, error: Failure }),
  notification("turn/completed", {
    turn: Schema.Struct({ status: Schema.String, error: nullable(Failure) }),
  }),
]);

const REQUIRED: ReadonlySet<string> = new Set<(typeof Notification.Type)["method"]>([
  "item/agentMessage/delta",
  "error",
  "turn/completed",
]);

interface Unreadable {
  readonly method: "unreadable";
  readonly params: { readonly threadId?: string };
}

export type Notification = typeof Notification.Type | Unreadable;

const decodeNotification = Schema.decodeUnknownOption(Notification);
const decodeThread = Schema.decodeUnknownOption(Schema.Struct({ threadId: Schema.String }));

export const readNotification = (method: string, params: unknown): Notification | undefined => {
  const known = decodeNotification({ method, params });
  if (Option.isSome(known)) return known.value;
  if (!REQUIRED.has(method)) return undefined;
  return { method: "unreadable", params: Option.getOrElse(decodeThread(params), () => ({})) };
};

const ToolRequest = Schema.Struct({
  method: Schema.Literal("item/tool/call"),
  params: Schema.Struct({ threadId: Schema.String, tool: Schema.String, arguments: Schema.Unknown }),
});
export type ToolRequest = typeof ToolRequest.Type;

export const readToolRequest = Schema.decodeUnknownOption(ToolRequest);

export const readMessage = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      id: Schema.optionalKey(Schema.Union([Schema.Number, Schema.String])),
      method: Schema.optionalKey(Schema.String),
      params: Schema.optionalKey(Schema.Unknown),
      result: Schema.optionalKey(Schema.Unknown),
      error: Schema.optionalKey(Schema.Unknown),
    }),
  ),
);

const decodeFailure = Schema.decodeUnknownOption(Failure);

export const readFailure = (error: unknown) =>
  new Error(Option.getOrElse(decodeFailure(error), () => ({ message: UNREADABLE })).message);
