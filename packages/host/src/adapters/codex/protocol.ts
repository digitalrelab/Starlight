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

const OpenedThread = Schema.Struct({
  thread: Identified,
  activePermissionProfile: nullable(Identified),
});

const replies = {
  initialize: Schema.Struct({ userAgent: Schema.String, codexHome: nullable(Schema.String) }),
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

const readRefusal = reader(Failure);

export const readFailure = (error: unknown) => new Error(readRefusal(error)?.message ?? UNREADABLE);

const notification = <const M extends string, const F extends Schema.Struct.Fields>(method: M, params: F) =>
  Schema.Struct({
    method: Schema.Literal(method),
    params: Schema.Struct({
      threadId: Schema.String,
      turnId: Schema.optionalKey(Schema.String),
      ...params,
    }),
  });

const toolItem = <const F extends Schema.Struct.Fields>(fields: F) =>
  Schema.Struct({ type: Schema.Literal("dynamicToolCall"), id: Schema.String, ...fields });

const imageItem = <const F extends Schema.Struct.Fields>(fields: F) =>
  Schema.Struct({ type: Schema.Literal("imageGeneration"), id: Schema.String, ...fields });

const Known = Schema.Union([
  notification("item/agentMessage/delta", { delta: Schema.String }),
  notification("item/reasoning/summaryPartAdded", {}),
  notification("item/reasoning/summaryTextDelta", { delta: Schema.String }),
  notification("item/started", {
    item: Schema.Union([toolItem({ tool: Schema.String, arguments: Schema.Unknown }), imageItem({})]),
  }),
  notification("item/completed", {
    item: Schema.Union([
      toolItem({ status: Schema.String, success: nullable(Schema.Boolean) }),
      imageItem({
        result: nullable(Schema.String),
        failure: nullable(Schema.Struct({ type: Schema.String })),
      }),
    ]),
  }),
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

export const turnIdOf = (params: Pick<Origin, "turnId"> & { readonly turn?: { readonly id?: string } }) =>
  params.turn?.id ?? params.turnId;

const originOf = (params: unknown): Origin => ({
  threadId: readThread(params)?.threadId,
  turnId: turnIdOf(readTurn(params) ?? {}),
});

export const readNotification = (method: string, params: unknown): Notification | undefined =>
  readKnown({ method, params }) ?? (REQUIRED.has(method) ? fault(UNREADABLE, originOf(params)) : undefined);

const ToolRequest = Schema.Struct({
  method: Schema.Literal("item/tool/call"),
  params: Schema.Struct({ threadId: Schema.String, tool: Schema.String, arguments: Schema.Unknown }),
});
export type ToolRequest = typeof ToolRequest.Type;

export const readToolRequest = reader(ToolRequest);

export const readMessage = reader(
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
