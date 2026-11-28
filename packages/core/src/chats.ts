import {
  type AgentProviderId,
  applyDraftChanges,
  type ChatMessage,
  type Draft,
  type DraftChange,
  type Chat,
  ChatBusy,
  type ChatDetail,
  type ChatEvent,
  type ChatId,
  ChatNotFound,
  type ModelChoice,
  ModelUnavailable,
  type ProjectId,
  type ProjectNotFound,
} from "@starlight/contracts";
import { Cause, Clock, Context, Effect, FiberMap, Layer, Option, PubSub, Stream } from "effect";
import {
  type AgentProviderDriver,
  AgentProviderDrivers,
  type AgentToolkit,
  type AgentTurnEvent,
  AuditLog,
  ChatStore,
  CurrentActor,
  IdGenerator,
  type StoredChat,
} from "./ports.ts";
import { AgentTools, genericToolTitle } from "./agent-tools.ts";
import { Projects } from "./projects.ts";

const TITLE_LENGTH = 80;
const BATCH_SIZE = 256;
const BATCH_WINDOW = "33 millis";

const INLINE_LINK = /\[((?:\\.|[^\]\\])*)\]\([^)\s]*\)/g;

const titleFrom = (text: string) => {
  const line = (text.trim().split("\n")[0] ?? "").replace(INLINE_LINK, (_, label: string) =>
    label.replace(/\\(.)/g, "$1"),
  );
  return line.length > TITLE_LENGTH ? `${line.slice(0, TITLE_LENGTH - 1)}…` : line;
};

const appendChange = (changes: Array<DraftChange>, change: DraftChange) => {
  const last = changes.at(-1);
  if (change._tag === "TextAppended" && last?._tag === "TextAppended") {
    changes[changes.length - 1] = { _tag: "TextAppended", text: last.text + change.text };
  } else {
    changes.push(change);
  }
};

const changeOf = (
  event: Exclude<AgentTurnEvent, { readonly _tag: "Completed" }>,
  toolkit: Option.Option<AgentToolkit>,
): Effect.Effect<DraftChange> => {
  switch (event._tag) {
    case "TextAppended":
      return Effect.succeed({ _tag: "TextAppended", text: event.text });
    case "ToolStarted":
      return Effect.map(
        Option.match(toolkit, {
          onNone: () => Effect.succeed(genericToolTitle(event.name)),
          onSome: ({ title }) => title(event.name, event.input),
        }),
        (title): DraftChange => ({ _tag: "ToolStarted", id: event.id, title }),
      );
    case "ToolFinished":
      return Effect.succeed({ _tag: "ToolFinished", id: event.id, failed: event.failed });
  }
};

interface Published {
  readonly chatId: ChatId;
  readonly event: ChatEvent;
}

export class Chats extends Context.Service<
  Chats,
  {
    readonly list: (projectId: ProjectId | null) => Effect.Effect<ReadonlyArray<Chat>>;
    readonly get: (id: ChatId) => Effect.Effect<ChatDetail, ChatNotFound>;
    readonly start: (
      projectId: ProjectId | null,
      text: string,
      model: ModelChoice,
    ) => Effect.Effect<Chat, ProjectNotFound | ModelUnavailable, CurrentActor>;
    readonly send: (
      id: ChatId,
      text: string,
      model: ModelChoice,
    ) => Effect.Effect<Chat, ChatNotFound | ChatBusy | ModelUnavailable, CurrentActor>;
    readonly rename: (id: ChatId, title: string) => Effect.Effect<Chat, ChatNotFound, CurrentActor>;
    readonly remove: (id: ChatId) => Effect.Effect<void, ChatNotFound, CurrentActor>;
    readonly watch: (id: ChatId) => Stream.Stream<ChatEvent, ChatNotFound>;
    readonly settledTurns: Stream.Stream<AgentProviderId>;
  }
>()("@starlight/core/Chats") {
  static readonly layer = Layer.effect(Chats)(
    Effect.gen(function* () {
      const store = yield* ChatStore;
      const projects = yield* Projects;
      const agentTools = yield* AgentTools;
      const drivers = yield* AgentProviderDrivers;
      const audit = yield* AuditLog;
      const ids = yield* IdGenerator;
      const events = yield* PubSub.unbounded<Published>();
      const settled = yield* PubSub.unbounded<AgentProviderId>();
      const turns = yield* FiberMap.make<ChatId>();
      const drafts = new Map<ChatId, Draft>();
      const failures = new Map<ChatId, string>();

      const publish = (chatId: ChatId, event: ChatEvent) => PubSub.publish(events, { chatId, event });

      const find = (id: ChatId) =>
        Effect.flatMap(store.find(id), (found) =>
          Option.isSome(found) ? Effect.succeed(found.value) : Effect.fail(new ChatNotFound({ chatId: id })),
        );

      const driverFor = ({ provider }: ModelChoice) =>
        Effect.fromNullishOr(drivers.get(provider)).pipe(
          Effect.mapError(() => new ModelUnavailable({ provider })),
        );

      const message = (id: string, role: ChatMessage["role"], parts: ChatMessage["parts"]) =>
        Effect.map(Clock.currentTimeMillis, (createdAt): ChatMessage => ({ id, role, parts, createdAt }));

      const failureOf = (cause: Cause.Cause<unknown>) => {
        const error = Cause.squash(cause);
        return error instanceof Error ? error.message : String(error);
      };

      const respond = (
        stored: StoredChat,
        driver: AgentProviderDriver,
        initial: Draft,
        prompt: string,
        model: ModelChoice,
      ) => {
        const id = stored.chat.id;
        const settle = (event: ChatEvent) =>
          Effect.suspend(() => {
            drafts.delete(id);
            return Effect.andThen(publish(id, event), PubSub.publish(settled, model.provider));
          });
        return Effect.gen(function* () {
          let draft = initial;
          let session = stored.session;
          const toolkit = Option.map(Option.fromNullishOr(stored.chat.projectId), agentTools.forProject);
          yield* driver.respond({ prompt, session, model, toolkit }).pipe(
            Stream.groupedWithin(BATCH_SIZE, BATCH_WINDOW),
            Stream.runForEach((events) =>
              Effect.gen(function* () {
                const changes: Array<DraftChange> = [];
                for (const event of events) {
                  if (event._tag === "Completed") session = event.session;
                  else appendChange(changes, yield* changeOf(event, toolkit));
                }
                if (changes.length === 0) return;
                draft = applyDraftChanges(draft, changes);
                drafts.set(id, draft);
                yield* publish(id, { _tag: "DraftChanged", id: draft.id, revision: draft.revision, changes });
              }),
            ),
          );
          if (Option.isSome(session)) yield* store.saveSession(id, session.value);
          const reply = yield* message(draft.id, "assistant", draft.parts);
          yield* store.append(id, reply);
          yield* settle({ _tag: "MessageAdded", message: reply });
        }).pipe(
          Effect.catchCause((cause) => {
            if (Cause.hasInterruptsOnly(cause)) return Effect.failCause(cause);
            const message = failureOf(cause);
            failures.set(id, message);
            return settle({ _tag: "TurnFailed", message });
          }),
        );
      };

      const release = (id: ChatId) => Effect.sync(() => drafts.delete(id));

      const resume = Effect.fnUntraced(function* (id: ChatId, model: ModelChoice) {
        const stored = yield* find(id);
        if (stored.chat.provider !== model.provider) {
          return yield* new ModelUnavailable({ provider: model.provider });
        }
        yield* store.saveModel(id, model);
        return [stored, yield* driverFor(model)] as const;
      });

      const deliver = Effect.fnUntraced(function* (
        stored: StoredChat,
        driver: AgentProviderDriver,
        draft: Draft,
        text: string,
        model: ModelChoice,
      ) {
        const chatId = stored.chat.id;
        drafts.set(chatId, draft);
        failures.delete(chatId);
        yield* Effect.gen(function* () {
          const prompt = yield* message(yield* ids.next, "user", [{ _tag: "Text", text }]);
          yield* store.append(chatId, prompt);
          yield* audit.record({ actor: yield* CurrentActor, action: "SendMessage", target: chatId });
          yield* publish(chatId, { _tag: "MessageAdded", message: prompt });
          yield* publish(chatId, { _tag: "DraftStarted", draft });
        }).pipe(Effect.onError(() => release(chatId)));
        yield* FiberMap.run(turns, chatId, respond(stored, driver, draft, text, model));
        return { ...stored.chat, model: model.model, effort: model.effort };
      });

      const get = (id: ChatId) =>
        Effect.map(find(id), ({ chat, messages }): ChatDetail => ({
          chat,
          messages,
          draft: drafts.get(id) ?? null,
          failure: failures.get(id) ?? null,
        }));

      return Chats.of({
        list: store.list,
        get,
        start: Effect.fn("Chats.start")(function* (projectId, text, model) {
          const driver = yield* driverFor(model);
          if (projectId !== null) yield* projects.get(projectId);
          const draft: Draft = { id: yield* ids.next, revision: 0, parts: [] };
          const chat = yield* store.create({ projectId, model, title: titleFrom(text) });
          return yield* deliver({ chat, messages: [], session: Option.none() }, driver, draft, text, model);
        }),
        send: Effect.fn("Chats.send")(function* (id, text, model) {
          if (drafts.has(id)) return yield* new ChatBusy({ chatId: id });
          const draft: Draft = { id: yield* ids.next, revision: 0, parts: [] };
          drafts.set(id, draft);
          const [stored, driver] = yield* resume(id, model).pipe(Effect.onError(() => release(id)));
          return yield* deliver(stored, driver, draft, text, model);
        }),
        rename: Effect.fn("Chats.rename")(function* (id, title) {
          const { chat } = yield* find(id);
          yield* store.rename(id, title);
          yield* audit.record({ actor: yield* CurrentActor, action: "RenameChat", target: id });
          return { ...chat, title };
        }),
        remove: Effect.fn("Chats.remove")(function* (id) {
          const { chat, session } = yield* find(id);
          yield* FiberMap.remove(turns, id);
          drafts.delete(id);
          failures.delete(id);
          yield* store.remove(id);
          const driver = drivers.get(chat.provider);
          if (driver && Option.isSome(session)) yield* driver.forget(session.value);
          yield* audit.record({ actor: yield* CurrentActor, action: "DeleteChat", target: id });
        }),
        watch: (id) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const subscription = yield* PubSub.subscribe(events);
              const detail = yield* get(id);
              return Stream.concat(
                Stream.make({ _tag: "Snapshot", detail } as const),
                Stream.fromSubscription(subscription).pipe(
                  Stream.filter((published) => published.chatId === id),
                  Stream.map((published) => published.event),
                ),
              );
            }),
          ),
        settledTurns: Stream.fromPubSub(settled),
      });
    }),
  );
}
