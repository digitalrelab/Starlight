import {
  type AgentAction,
  type Approval,
  type ApprovalAnswer,
  type Chat,
  type ChatId,
  EntryId,
  LocalSource,
} from "@starlight/contracts";
import { Context, Deferred, Effect, Layer, Option, PubSub, Stream } from "effect";
import { AuditLog, ChatStore, CurrentActor, IdGenerator } from "#ports.ts";
import { ownerOf, Projects } from "#projects.ts";

const PROTECTED = new Set([".git", ".claude", ".codex", ".husky", ".idea", ".vscode"]);

const CHANGES_LIMIT = 100_000;

const IGNORABLE = /\p{Default_Ignorable_Code_Point}/gu;

const isProtected = (name: string) =>
  PROTECTED.has(name.replace(IGNORABLE, "").normalize("NFKC").toLowerCase());

type Verdict = "allow" | "deny" | "ask";

interface Grants {
  readonly edits: boolean;
  readonly commands: ReadonlySet<string>;
}

interface Pending {
  readonly chatId: ChatId;
  readonly approval: Approval;
  readonly allowed: Deferred.Deferred<boolean>;
}

const NO_GRANTS: Grants = { edits: false, commands: new Set() };

const commandKey = ({ command, directory }: Extract<AgentAction, { readonly _tag: "Command" }>) =>
  JSON.stringify([directory, command]);

const grant = (grants: Grants, action: AgentAction): Grants => {
  switch (action._tag) {
    case "Edit":
      return { ...grants, edits: true };
    case "Command":
      return { ...grants, commands: new Set([...grants.commands, commandKey(action)]) };
    case "Read":
      return grants;
  }
};

const verdictOn = (
  { access }: Chat,
  { edits, commands }: Grants,
  { action, repeatable }: Approval,
): Verdict => {
  if (access === "read") return "deny";
  if (access === "full") return "allow";
  switch (action._tag) {
    case "Edit":
      return repeatable && (access === "edit" || edits) ? "allow" : "ask";
    case "Command":
      return commands.has(commandKey(action)) ? "allow" : "ask";
    case "Read":
      return "ask";
  }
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
    readonly request: (chatId: ChatId, action: AgentAction) => Effect.Effect<boolean>;
    readonly answer: (
      chatId: ChatId,
      approvalId: string,
      answer: ApprovalAnswer,
    ) => Effect.Effect<void, never, CurrentActor>;
    readonly pending: (chatId: ChatId) => ReadonlyArray<Approval>;
    readonly reconsider: (chatId: ChatId) => Effect.Effect<void>;
    readonly forget: (chatId: ChatId) => Effect.Effect<void>;
    readonly changes: Stream.Stream<ChatId>;
  }
>()("@starlight/core/Approvals") {
  static readonly layer = Layer.effect(Approvals)(
    Effect.gen(function* () {
      const chats = yield* ChatStore;
      const projects = yield* Projects;
      const audit = yield* AuditLog;
      const ids = yield* IdGenerator;
      const changes = yield* PubSub.unbounded<ChatId>();
      const waiting = new Map<string, Pending>();
      const grants = new Map<ChatId, Grants>();

      const isOrdinary = ({ projectId }: Chat, path: string) =>
        Effect.gen(function* () {
          if (projectId === null) return false;
          const project = yield* projects.get(projectId);
          const driver = yield* projects.driverFor(LocalSource);
          const id = yield* driver.destinationOf(EntryId.make(path));
          const owner = ownerOf([project], driver, { source: LocalSource, id });
          return owner !== undefined && !id.split("/").some(isProtected);
        }).pipe(Effect.orElseSucceed(() => false));

      const isRepeatable = (chat: Chat, action: AgentAction) => {
        switch (action._tag) {
          case "Edit":
            return Effect.map(
              Effect.forEach(action.files, (path) => isOrdinary(chat, path)),
              (ordinary) => ordinary.length > 0 && ordinary.every(Boolean),
            );
          case "Command":
            return Effect.succeed(true);
          case "Read":
            return Effect.succeed(false);
        }
      };

      const settle = Effect.fnUntraced(function* ({ chatId, approval, allowed }: Pending) {
        const found = yield* chats.find(chatId);
        const verdict = Option.match(found, {
          onNone: (): Verdict => "deny",
          onSome: ({ chat }) => verdictOn(chat, grants.get(chatId) ?? NO_GRANTS, approval),
        });
        if (verdict !== "ask") yield* Deferred.succeed(allowed, verdict === "allow");
      });

      const reconsider = (chatId: ChatId) =>
        Effect.forEach(
          [...waiting.values()].filter((pending) => pending.chatId === chatId),
          settle,
          { discard: true },
        );

      return Approvals.of({
        request: Effect.fn("Approvals.request")(function* (chatId, action) {
          const found = yield* chats.find(chatId);
          if (Option.isNone(found)) return false;
          const { chat } = found.value;
          const approval: Approval = {
            id: yield* ids.next,
            action: previewOf(action),
            repeatable: yield* isRepeatable(chat, action),
          };
          const pending: Pending = { chatId, approval, allowed: yield* Deferred.make<boolean>() };
          const allowed = yield* Effect.acquireUseRelease(
            Effect.sync(() => waiting.set(approval.id, pending)),
            () =>
              Effect.gen(function* () {
                yield* settle(pending);
                if (!(yield* Deferred.isDone(pending.allowed))) yield* PubSub.publish(changes, chatId);
                return yield* Deferred.await(pending.allowed);
              }),
            () =>
              Effect.andThen(
                Effect.sync(() => waiting.delete(approval.id)),
                PubSub.publish(changes, chatId),
              ),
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
          const { action, repeatable } = pending.approval;
          const repeats = answer === "allowForChat" && repeatable;
          yield* settle(pending);
          if (!(yield* Deferred.succeed(pending.allowed, answer !== "deny"))) return;
          if (repeats) grants.set(chatId, grant(grants.get(chatId) ?? NO_GRANTS, action));
          yield* audit.record({
            actor: yield* CurrentActor,
            action: "AnswerApproval",
            target: JSON.stringify({ chatId, answer, ...summaryOf(action) }),
          });
          if (repeats) yield* reconsider(chatId);
        }),
        pending: (chatId) =>
          [...waiting.values()].flatMap((pending) => (pending.chatId === chatId ? [pending.approval] : [])),
        reconsider,
        forget: (chatId) =>
          Effect.andThen(
            Effect.sync(() => grants.delete(chatId)),
            reconsider(chatId),
          ),
        changes: Stream.fromPubSub(changes),
      });
    }),
  );
}
