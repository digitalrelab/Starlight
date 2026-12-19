import {
  type AgentAccess,
  type AgentAction,
  type AgentCommand,
  type AgentQuestions,
  type Approval,
  type ApprovalAnswer,
  type Chat,
  type ChatId,
  EntryId,
  LocalSource,
  type McpToolCall,
  type ProvidedSecrets,
  type QuestionAnswers,
  type RequestedAction,
  type SecretCommand,
  type SecretValues,
  type StartedStep,
} from "@starlight/contracts";
import {
  Array as Arr,
  Context,
  Deferred,
  Effect,
  Layer,
  Option,
  PubSub,
  type Redacted,
  Stream,
  SynchronizedRef,
} from "effect";
import { limitLength } from "#limit-length.ts";
import {
  AgentAccessStore,
  AuditLog,
  ChatStore,
  CurrentActor,
  IdGenerator,
  type ShellCommand,
} from "#ports.ts";
import { ownerOf, Projects } from "#projects.ts";
import { StepEndings } from "#step-endings.ts";

const PROTECTED = [".git", ".claude", ".codex", ".husky", ".idea", ".vscode"];

const CHANGES_LIMIT = 100_000;

type UnpromptedKind = "SandboxedCommand" | "ProcessRequest";

interface RememberedSecret {
  readonly value: Redacted.Redacted<string>;
  readonly allowRepeats: boolean;
}

type Asked = Omit<Approval, "rememberedSecrets">;

interface Grant {
  readonly secrets: SecretValues;
  readonly answers: QuestionAnswers;
}

const ALLOWED: Grant = { secrets: [], answers: [] };

interface Pending {
  readonly chatId: ChatId;
  readonly approval: Asked;
  readonly granted: Deferred.Deferred<Option.Option<Grant>>;
  asked: boolean;
}

const repeatKeyOf = (action: RequestedAction) => {
  switch (action._tag) {
    case "SecretCommand":
    case "Command":
      return JSON.stringify(["Command", action.directory, action.command]);
    case "McpToolCall":
      return JSON.stringify(["McpToolCall", action.server, action.tool]);
    default:
      return undefined;
  }
};

const secretKey = ({ name, label, detail }: SecretCommand["secrets"][number]) =>
  JSON.stringify([name, label, detail ?? null]);

const previewOf = (action: RequestedAction): RequestedAction => {
  switch (action._tag) {
    case "Edit":
      return { ...action, changes: limitLength(action.changes, CHANGES_LIMIT) };
    case "McpToolCall":
      return { ...action, input: limitLength(action.input, CHANGES_LIMIT) };
    default:
      return action;
  }
};

const summaryOf = (action: RequestedAction) => {
  switch (action._tag) {
    case "Edit":
      return { files: action.files };
    case "McpToolCall":
      return { server: action.server, tool: action.tool };
    default:
      return action;
  }
};

const answersFit = ({ questions }: AgentQuestions, answers: QuestionAnswers) =>
  answers.length === questions.length &&
  questions.every(({ multiSelect }, index) => multiSelect || (answers[index]?.length ?? 0) <= 1);

export class Approvals extends Context.Service<
  Approvals,
  {
    readonly access: Effect.Effect<AgentAccess>;
    readonly setAccess: (access: AgentAccess) => Effect.Effect<AgentAccess>;
    readonly request: (
      chatId: ChatId,
      action: AgentAction | McpToolCall,
      step: StartedStep | null,
    ) => Effect.Effect<boolean>;
    readonly blockIfReadOnly: (chatId: ChatId, step: StartedStep | null) => Effect.Effect<boolean>;
    readonly requestUnprompted: (
      chatId: ChatId,
      command: AgentCommand,
      kind: UnpromptedKind,
      step: StartedStep | null,
    ) => Effect.Effect<boolean>;
    readonly requestSecrets: (
      chatId: ChatId,
      action: SecretCommand,
      step: StartedStep | null,
    ) => Effect.Effect<Option.Option<ShellCommand["env"]>>;
    readonly requestAnswers: (
      chatId: ChatId,
      action: AgentQuestions,
      step: StartedStep,
    ) => Effect.Effect<Option.Option<QuestionAnswers>>;
    readonly answer: (
      chatId: ChatId,
      approvalId: string,
      answer: ApprovalAnswer,
    ) => Effect.Effect<void, never, CurrentActor>;
    readonly declineMainAgent: (chatId: ChatId) => Effect.Effect<boolean, never, CurrentActor>;
    readonly provideSecrets: (
      chatId: ChatId,
      approvalId: string,
      secrets: ProvidedSecrets,
      allowRepeats: boolean,
    ) => Effect.Effect<void, never, CurrentActor>;
    readonly answerQuestions: (
      chatId: ChatId,
      approvalId: string,
      answers: QuestionAnswers,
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
      const stepEndings = yield* StepEndings;
      const changes = yield* PubSub.unbounded<ChatId>();
      const waiting = new Map<string, Pending>();
      const repeats = new Map<ChatId, ReadonlySet<string>>();
      const remembered = new Map<ChatId, Map<string, RememberedSecret>>();
      const access = yield* SynchronizedRef.make(
        Option.getOrElse(yield* store.load, (): AgentAccess => "ask"),
      );

      const isOrdinary = ({ workingProjectId }: Chat, path: string) =>
        Effect.gen(function* () {
          if (workingProjectId === null) return false;
          const project = yield* projects.get(workingProjectId);
          const driver = yield* projects.driverFor(LocalSource);
          const id = yield* driver.destinationOf(EntryId.make(path));
          const owner = ownerOf([project], driver, { source: LocalSource, id });
          return owner !== undefined && !driver.passesThrough(id, PROTECTED);
        }).pipe(Effect.orElseSucceed(() => false));

      const isAutomatic = (chat: Chat, action: RequestedAction) =>
        action._tag === "Edit" && action.files.length > 0
          ? Effect.map(
              Effect.forEach(action.files, (path) => isOrdinary(chat, path)),
              (ordinary) => ordinary.every(Boolean),
            )
          : Effect.succeed(false);

      const grantFor = (chatId: ChatId, action: RequestedAction): Option.Option<Grant> => {
        if (action._tag === "Questions") return Option.none();
        if (action._tag !== "SecretCommand") return Option.some(ALLOWED);
        const known = remembered.get(chatId);
        const values = Option.all(
          action.secrets.map((secret) => {
            const entry = known?.get(secretKey(secret));
            return entry?.allowRepeats ? Option.some(entry.value) : Option.none();
          }),
        );
        return Option.map(values, (secrets) => ({ ...ALLOWED, secrets }));
      };

      const settle = ({ chatId, approval: { action, automatic }, granted }: Pending) =>
        Effect.flatMap(SynchronizedRef.get(access), (current) => {
          if (action._tag === "Questions") return Effect.void;
          if (current === "read") return Deferred.succeed(granted, Option.none());
          const key = repeatKeyOf(action);
          const allowed =
            current === "full" ||
            (current === "edit" && automatic) ||
            (key !== undefined && repeats.get(chatId)?.has(key));
          if (!allowed) return Effect.void;
          const grant = grantFor(chatId, action);
          return Option.isSome(grant) ? Deferred.succeed(granted, grant) : Effect.void;
        });

      const reconsider = Effect.suspend(() =>
        Effect.forEach([...waiting.values()], settle, { discard: true }),
      );

      const recordRequest = (
        { id, provider }: Chat,
        action: RequestedAction,
        allowed: boolean,
        kind: string = action._tag,
      ) =>
        audit.record({
          actor: { _tag: "Agent", id: provider },
          action: allowed ? `Agent${kind}` : `Agent${kind}Refused`,
          target: JSON.stringify({ chatId: id, ...summaryOf(action) }),
        });

      const ask = Effect.fn("Approvals.ask")(function* (
        chatId: ChatId,
        action: RequestedAction,
        step: StartedStep | null,
      ) {
        const found = yield* chats.find(chatId);
        if (Option.isNone(found)) return Option.none();
        const { chat } = found.value;
        const approval: Asked = {
          id: yield* ids.next,
          step,
          action: previewOf(action),
          automatic: yield* isAutomatic(chat, action),
        };
        const pending: Pending = {
          chatId,
          approval,
          granted: yield* Deferred.make<Option.Option<Grant>>(),
          asked: false,
        };
        const granted = yield* Effect.acquireUseRelease(
          Effect.sync(() => waiting.set(approval.id, pending)),
          () =>
            Effect.gen(function* () {
              yield* settle(pending);
              pending.asked = !(yield* Deferred.isDone(pending.granted));
              if (pending.asked) yield* PubSub.publish(changes, chatId);
              return yield* Deferred.await(pending.granted);
            }),
          () =>
            Effect.suspend(() => {
              waiting.delete(approval.id);
              return pending.asked ? PubSub.publish(changes, chatId) : Effect.void;
            }),
        );
        if (Option.isNone(granted) && action._tag !== "Questions") {
          yield* stepEndings.record(chatId, step, pending.asked ? "declined" : "blocked");
        }
        yield* recordRequest(chat, action, Option.isSome(granted));
        return granted;
      });

      const blockIfReadOnly = Effect.fnUntraced(function* (chatId: ChatId, step: StartedStep | null) {
        const blocked = (yield* SynchronizedRef.get(access)) === "read";
        if (blocked) yield* stepEndings.record(chatId, step, "blocked");
        return blocked;
      });

      const isAsked = ({ asked }: Pending) => asked;

      const rememberedIn = (chatId: ChatId, action: RequestedAction) => {
        const known = remembered.get(chatId);
        if (!known || action._tag !== "SecretCommand") return [];
        return action.secrets.filter((secret) => known.has(secretKey(secret))).map(({ name }) => name);
      };

      const inChat = (chatId: ChatId) => [...waiting.values()].filter((pending) => pending.chatId === chatId);

      const find = (chatId: ChatId, approvalId: string) => {
        const pending = waiting.get(approvalId);
        return pending?.chatId === chatId ? pending : undefined;
      };

      const decide = (pending: Pending, granted: Option.Option<Grant>) =>
        Effect.andThen(settle(pending), Deferred.succeed(pending.granted, granted));

      const respond = Effect.fnUntraced(function* (pending: Pending, answer: ApprovalAnswer) {
        const { chatId, approval } = pending;
        const { action } = approval;
        const grant = answer === "deny" ? Option.none() : grantFor(chatId, action);
        if (answer !== "deny" && Option.isNone(grant)) return false;
        if (!(yield* decide(pending, grant))) return false;
        const repeatKey = answer === "allowRepeats" ? repeatKeyOf(action) : undefined;
        if (repeatKey !== undefined)
          repeats.set(chatId, new Set([...(repeats.get(chatId) ?? []), repeatKey]));
        yield* audit.record({
          actor: yield* CurrentActor,
          action: "AnswerApproval",
          target: JSON.stringify({ chatId, answer, ...summaryOf(action) }),
        });
        if (repeatKey !== undefined) yield* reconsider;
        return true;
      });

      return Approvals.of({
        access: SynchronizedRef.get(access),
        setAccess: (next) =>
          SynchronizedRef.getAndUpdateEffect(access, () => Effect.as(store.save(next), next)).pipe(
            Effect.tap(reconsider),
            Effect.uninterruptible,
          ),
        request: (chatId, action, step) => Effect.map(ask(chatId, action, step), Option.isSome),
        blockIfReadOnly,
        requestUnprompted: Effect.fn("Approvals.requestUnprompted")(function* (chatId, command, kind, step) {
          const found = yield* chats.find(chatId);
          if (Option.isNone(found)) return false;
          const allowed = !(yield* blockIfReadOnly(chatId, step));
          yield* recordRequest(found.value.chat, command, allowed, kind);
          return allowed;
        }),
        requestSecrets: (chatId, action, step) =>
          Effect.map(
            ask(chatId, action, step),
            Option.map(({ secrets }) =>
              Object.fromEntries(Arr.zipWith(action.secrets, secrets, ({ name }, value) => [name, value])),
            ),
          ),
        requestAnswers: (chatId, action, step) =>
          Effect.map(
            ask(chatId, action, step),
            Option.map(({ answers }) => answers),
          ),
        answer: Effect.fn("Approvals.answer")(function* (chatId, approvalId, answer) {
          const pending = find(chatId, approvalId);
          if (!pending) return;
          yield* respond(pending, answer);
        }),
        declineMainAgent: Effect.fn("Approvals.declineMainAgent")(function* (chatId) {
          const fromMainAgent = inChat(chatId).filter(
            ({ approval }) => approval.step?.startedBy === undefined,
          );
          const answered = yield* Effect.forEach(fromMainAgent, (pending) => respond(pending, "deny"));
          return answered.some(Boolean);
        }),
        provideSecrets: Effect.fn("Approvals.provideSecrets")(
          function* (chatId, approvalId, secrets, allowRepeats) {
            const pending = find(chatId, approvalId);
            if (!pending) return;
            const { action } = pending.approval;
            if (action._tag !== "SecretCommand" || action.secrets.length !== secrets.length) return;
            const known = remembered.get(chatId) ?? new Map<string, RememberedSecret>();
            const values = Option.all(
              action.secrets.map((secret, index) =>
                Option.fromNullishOr(secrets[index] ?? known.get(secretKey(secret))?.value),
              ),
            );
            if (Option.isNone(values)) return;
            if (!(yield* decide(pending, Option.some({ ...ALLOWED, secrets: values.value })))) return;
            for (const [index, [secret, value]] of Arr.zip(action.secrets, values.value).entries()) {
              if (allowRepeats || secrets[index] !== null)
                known.set(secretKey(secret), { value, allowRepeats });
            }
            remembered.set(chatId, known);
            yield* audit.record({
              actor: yield* CurrentActor,
              action: "ProvideSecrets",
              target: JSON.stringify({ chatId, allowRepeats, ...summaryOf(action) }),
            });
            if (allowRepeats) yield* reconsider;
          },
        ),
        answerQuestions: Effect.fn("Approvals.answerQuestions")(function* (chatId, approvalId, answers) {
          const pending = find(chatId, approvalId);
          if (!pending) return;
          const { action } = pending.approval;
          if (action._tag !== "Questions" || !answersFit(action, answers)) return;
          if (!(yield* decide(pending, Option.some({ ...ALLOWED, answers })))) return;
          yield* audit.record({
            actor: yield* CurrentActor,
            action: "AnswerQuestions",
            target: JSON.stringify({ chatId, questions: action.questions.length }),
          });
        }),
        pending: (chatId) =>
          inChat(chatId)
            .filter(isAsked)
            .map(({ approval }) => {
              const { action } = approval;
              const rememberedSecrets = rememberedIn(chatId, action);
              if (action._tag === "SecretCommand" && Option.isSome(grantFor(chatId, action))) {
                const { command, directory } = action;
                return {
                  ...approval,
                  action: { _tag: "Command" as const, command, directory },
                  rememberedSecrets,
                };
              }
              return { ...approval, rememberedSecrets };
            }),
        forget: (chatId) =>
          Effect.sync(() => {
            repeats.delete(chatId);
            remembered.delete(chatId);
          }),
        changes: Stream.fromPubSub(changes),
        waitingChatCount: Stream.fromPubSub(changes).pipe(
          Stream.map(() => new Set([...waiting.values()].filter(isAsked).map(({ chatId }) => chatId)).size),
          Stream.changes,
        ),
      });
    }),
  );
}
