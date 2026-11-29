import {
  type AgentAccess,
  type AgentAction,
  type Approval,
  type ApprovalAnswer,
  type Chat,
  type ChatId,
  EntryId,
  LocalSource,
} from "@starlight/contracts";
import { Context, Deferred, Effect, Layer, Option, PubSub, Stream, SynchronizedRef } from "effect";
import { AgentAccessStore, AuditLog, ChatStore, CurrentActor, IdGenerator } from "#ports.ts";
import { ownerOf, Projects } from "#projects.ts";

const PROTECTED = new Set([".git", ".claude", ".codex", ".husky", ".idea", ".vscode"]);

const CHANGES_LIMIT = 100_000;

const IGNORABLE = /\p{Default_Ignorable_Code_Point}/gu;

const isProtected = (name: string) =>
  PROTECTED.has(name.replace(IGNORABLE, "").normalize("NFKC").toLowerCase());

type Verdict = "allow" | "deny" | "ask";

interface Pending {
  readonly chatId: ChatId;
  readonly approval: Approval;
  readonly allowed: Deferred.Deferred<boolean>;
}

const commandKey = ({ command, directory }: Extract<AgentAction, { readonly _tag: "Command" }>) =>
  JSON.stringify([directory, command]);

const verdictOn = (
  access: AgentAccess,
  repeats: ReadonlySet<string> | undefined,
  { action, automatic }: Approval,
): Verdict => {
  if (access === "read") return "deny";
  if (access === "full" || (access === "edit" && automatic)) return "allow";
  return action._tag === "Command" && repeats?.has(commandKey(action)) ? "allow" : "ask";
};

const previewOf = (action: AgentAction): AgentAction => {
  if (action._tag !== "Edit" || action.changes.length <= CHANGES_LIMIT) return action;
  const hidden = action.changes.length - CHANGES_LIMIT;
  return {
    ...action,
    changes: `${action.changes.slice(0, CHANGES_LIMIT)}\n\n[${hidden} more characters aren't shown.]`,
  };
};

const summaryOf = (action: AgentAction) => (action._tag === "Edit" ? { files: action.files } : action);

export class Approvals extends Context.Service<
  Approvals,
  {
    readonly access: Effect.Effect<AgentAccess>;
    readonly setAccess: (access: AgentAccess) => Effect.Effect<AgentAccess>;
    readonly request: (chatId: ChatId, action: AgentAction) => Effect.Effect<boolean>;
    readonly answer: (
      chatId: ChatId,
      approvalId: string,
      answer: ApprovalAnswer,
    ) => Effect.Effect<void, never, CurrentActor>;
    readonly pending: (chatId: ChatId) => ReadonlyArray<Approval>;
    readonly forget: (chatId: ChatId) => Effect.Effect<void>;
    readonly changes: Stream.Stream<ChatId>;
    readonly waitingChatCount: Stream.Stream<number>;
  }
>()("@starlight/core/Approvals") {
  static readonly layer = Layer.effect(Approvals)(
    Effect.gen(function* () {
      const store = yield* AgentAccessStore;
      const chats = yield* ChatStore;
      const projects = yield* Projects;
      const audit = yield* AuditLog;
      const ids = yield* IdGenerator;
      const changes = yield* PubSub.unbounded<ChatId>();
      const waiting = new Map<string, Pending>();
      const repeats = new Map<ChatId, ReadonlySet<string>>();
      const access = yield* SynchronizedRef.make(
        Option.getOrElse(yield* store.load, (): AgentAccess => "ask"),
      );

      const isOrdinary = ({ projectId }: Chat, path: string) =>
        Effect.gen(function* () {
          const project = yield* projects.get(projectId);
          const driver = yield* projects.driverFor(LocalSource);
          const id = yield* driver.destinationOf(EntryId.make(path));
          const owner = ownerOf([project], driver, { source: LocalSource, id });
          return owner !== undefined && !id.split("/").some(isProtected);
        }).pipe(Effect.orElseSucceed(() => false));

      const isAutomatic = (chat: Chat, action: AgentAction) =>
        action._tag === "Edit" && action.files.length > 0
          ? Effect.map(
              Effect.forEach(action.files, (path) => isOrdinary(chat, path)),
              (ordinary) => ordinary.every(Boolean),
            )
          : Effect.succeed(false);

      const settle = ({ chatId, approval, allowed }: Pending) =>
        Effect.flatMap(SynchronizedRef.get(access), (current) => {
          const verdict = verdictOn(current, repeats.get(chatId), approval);
          return verdict === "ask" ? Effect.void : Deferred.succeed(allowed, verdict === "allow");
        });

      const countWaitingChats = () => new Set([...waiting.values()].map(({ chatId }) => chatId)).size;

      const reconsider = Effect.suspend(() =>
        Effect.forEach([...waiting.values()], settle, { discard: true }),
      );

      return Approvals.of({
        access: SynchronizedRef.get(access),
        setAccess: (next) =>
          SynchronizedRef.getAndUpdateEffect(access, () => Effect.as(store.save(next), next)).pipe(
            Effect.tap(reconsider),
            Effect.uninterruptible,
          ),
        request: Effect.fn("Approvals.request")(function* (chatId, action) {
          const found = yield* chats.find(chatId);
          if (Option.isNone(found)) return false;
          const { chat } = found.value;
          const approval: Approval = {
            id: yield* ids.next,
            action: previewOf(action),
            automatic: yield* isAutomatic(chat, action),
          };
          const pending: Pending = { chatId, approval, allowed: yield* Deferred.make<boolean>() };
          let asked = false;
          const allowed = yield* Effect.acquireUseRelease(
            Effect.sync(() => waiting.set(approval.id, pending)),
            () =>
              Effect.gen(function* () {
                yield* settle(pending);
                asked = !(yield* Deferred.isDone(pending.allowed));
                if (asked) yield* PubSub.publish(changes, chatId);
                return yield* Deferred.await(pending.allowed);
              }),
            () =>
              Effect.suspend(() => {
                waiting.delete(approval.id);
                return asked ? PubSub.publish(changes, chatId) : Effect.void;
              }),
          );
          yield* audit.record({
            actor: { _tag: "Agent", id: chat.provider },
            action: allowed ? `Agent${action._tag}` : `Agent${action._tag}Refused`,
            target: JSON.stringify({ chatId, ...summaryOf(action) }),
          });
          return allowed;
        }),
        answer: Effect.fn("Approvals.answer")(function* (chatId, approvalId, answer) {
          const pending = waiting.get(approvalId);
          if (pending?.chatId !== chatId) return;
          const { action } = pending.approval;
          yield* settle(pending);
          if (!(yield* Deferred.succeed(pending.allowed, answer !== "deny"))) return;
          const remembers = answer === "allowRepeats" && action._tag === "Command";
          if (remembers) repeats.set(chatId, new Set([...(repeats.get(chatId) ?? []), commandKey(action)]));
          yield* audit.record({
            actor: yield* CurrentActor,
            action: "AnswerApproval",
            target: JSON.stringify({ chatId, answer, ...summaryOf(action) }),
          });
          if (remembers) yield* reconsider;
        }),
        pending: (chatId) =>
          [...waiting.values()].flatMap((pending) => (pending.chatId === chatId ? [pending.approval] : [])),
        forget: (chatId) => Effect.sync(() => void repeats.delete(chatId)),
        changes: Stream.fromPubSub(changes),
        waitingChatCount: Stream.unwrap(
          Effect.map(PubSub.subscribe(changes), (subscription) =>
            Stream.fromSubscription(subscription).pipe(
              Stream.map(countWaitingChats),
              Stream.prepend([countWaitingChats()]),
              Stream.changes,
            ),
          ),
        ),
      });
    }),
  );
}
