import {
  type Activity,
  type AgentAccess,
  type AgentAction,
  type AgentActionKind,
  type AgentProviderId,
  applyDraftChanges,
  type ChatMessage,
  type Draft,
  type DraftChange,
  type EditedFile,
  type EntryRef,
  endTool,
  filesIn,
  findContextFull,
  findInterrupted,
  type Hunk,
  imageLabel,
  imagesIn,
  isCompacting,
  isCreatingPage,
  isRequestedCompaction,
  isStartingFresh,
  isSteerable,
  isSubagentRunning,
  isAskingQuestions,
  isToolUnfinished,
  isUpdatePart,
  labelImageReferences,
  type MessagePart,
  type ApprovalAnswer,
  type QuestionAnswers,
  type ImageState,
  type Approval,
  type Chat,
  type ChatStatus,
  ChatBusy,
  type ChatDetail,
  type ChatEvent,
  type ChatId,
  ChatNotFound,
  type ChatPrompt,
  type ChatPromptError,
  type ChatQueue,
  type ChatSendError,
  type ChatSummary,
  type ContextSize,
  copyIdOf,
  type ModelChoice,
  ModelUnavailable,
  type GenerationEnded,
  type ProcessEnded,
  type ProcessOutput,
  type ProjectId,
  type ProjectNotFound,
  type ProvidedSecrets,
  type PullRequestMerged,
  type RemovedChats,
  RewindFailed,
  type StartedStep,
  type StepTitle,
  type StoredImage,
  type UpdatePart,
} from "@starlight/contracts";
import {
  Array as Arr,
  Cause,
  Clock,
  Context,
  Deferred,
  Effect,
  Exit,
  FiberMap,
  FiberSet,
  Layer,
  Option,
  PubSub,
  Queue,
  Schedule,
  Stream,
  Struct,
} from "effect";
import {
  type AgentContent,
  AgentCutFailed,
  type AgentProviderDriver,
  AgentProviderDrivers,
  type AgentToolkit,
  type AgentTurnEvent,
  AgentTurnFailed,
  type AgentTurnIds,
  AuditLog,
  caughtUp,
  type ChatProgress,
  ChatStore,
  CurrentActor,
  type CutSession,
  type FileEdit,
  HeldWorkStore,
  IdGenerator,
  type NewMessage,
  type PendingRewind,
  type ReadyChat,
  type StoredChat,
  type StoredQueuedMessage,
} from "./ports.ts";
import { Approvals } from "./agent-access/approvals.ts";
import { askQuestions } from "./agent-access/questions.ts";
import { actionTitle, setupTitle, webLookupTitle } from "./agent-access/action-title.ts";
import { AgentWorkspaces } from "./agent-access/workspaces.ts";
import { AgentTools } from "./agent-tools/agent-tools.ts";
import { isFromAgent, makeAutomaticReplies, undeliveredUpdates, updateText } from "./chat-updates.ts";
import { ChatFiles } from "./chat-files.ts";
import { ChatImages } from "./chat-images.ts";
import { ChatPages } from "./chat-pages.ts";
import { ChatTitles, firstMessageTitle } from "./chat-titles.ts";
import { Cleanups } from "./cleanups.ts";
import { CopyHeads } from "./copy-heads.ts";
import { CONTINUE, INTERRUPTED, unansweredPrompts } from "./continuation.ts";
import { type EndedGeneration, Generations } from "./generations.ts";
import { handoffOf } from "./handoff.ts";
import { keepRunning } from "./keep-running.ts";
import { MessageSuggestions } from "./message-suggestions.ts";
import { makeKeyedLimit } from "./keyed-limit.ts";
import { limitLength } from "./limit-length.ts";
import { planRewind } from "./plan-rewind.ts";
import { type EndedProcess, Processes } from "./processes.ts";
import { Projects } from "./projects.ts";
import { makeRewoundPeriods } from "./rewound-periods.ts";
import { type StepEnding, StepEndings } from "./step-endings.ts";
import { stepErrorOf } from "./step-error.ts";
import { makeTurnClock, type TurnClock } from "./turn-clock.ts";
import { type TrackStep, Worktrees } from "./worktrees.ts";

const BATCH_SIZE = 256;
const BATCH_WINDOW = "33 millis";
const SAVE_INTERVAL = "1 second";
const HELD_WORK_EXPIRY_MS = 5 * 60 * 1000;
const DELETE_CONCURRENCY = 8;
const READ_CONCURRENCY = 4;
const REPORT_LIMIT = 20_000;
const UNSAVED = "This reply isn't saved yet. Starlight will keep trying.";
const IMAGE_UNSAVED = "Starlight couldn't save this image.";
const IMAGE_UNFINISHED = "This image wasn't finished.";
const PAGE_UNFINISHED = "This page wasn't finished.";

const appendChange = (changes: Array<DraftChange>, change: DraftChange) => {
  const last = changes.at(-1);
  if ((change._tag === "TextAppended" || change._tag === "ThinkingAppended") && last?._tag === change._tag) {
    changes[changes.length - 1] = { _tag: change._tag, text: last.text + change.text };
  } else {
    changes.push(change);
  }
};

type Ending = Extract<MessagePart, { readonly _tag: "Stopped" | "Interrupted" | "Failed" }>;

const endPart = (part: MessagePart, ending: Ending | null, endedAt: number): MessagePart => {
  const status = ending?._tag === "Interrupted" ? "interrupted" : "stopped";
  if (isToolUnfinished(part)) return endTool(part, status);
  if (isSubagentRunning(part)) return { ...part, status, endedAt };
  if (isAskingQuestions(part)) return { ...part, status };
  if (part._tag === "Image" && part.state._tag === "Generating") {
    return { ...part, state: { _tag: "Failed", message: IMAGE_UNFINISHED } };
  }
  if (isCreatingPage(part)) return { ...part, state: { _tag: "Failed", message: PAGE_UNFINISHED } };
  if (isCompacting(part)) return { ...part, status: "failed" };
  return part;
};

const endReply = (reply: ChatMessage, cause: Ending | null): ChatMessage => {
  const ending: Ending | null =
    cause?._tag === "Interrupted" && reply.parts.some(isRequestedCompaction) ? { _tag: "Stopped" } : cause;
  return {
    ...reply,
    parts: [
      ...reply.parts
        .filter((part) => !isStartingFresh(part) && (ending?._tag === "Failed" || !isCompacting(part)))
        .map((part) => endPart(part, ending, reply.createdAt)),
      ...(ending ? [reply.parts.some(isStartingFresh) ? { ...ending, contextFull: true } : ending] : []),
    ],
  };
};

const carriesOver = (part: MessagePart) =>
  isCreatingPage(part) ||
  isCompacting(part) ||
  isSubagentRunning(part) ||
  (isToolUnfinished(part) && part.startedBy !== undefined);

const continueBelow = (reply: ChatMessage): ChatMessage => ({
  ...reply,
  parts: reply.parts.flatMap((part): ReadonlyArray<MessagePart> => {
    if (isSubagentRunning(part)) return [{ ...part, status: "continued", endedAt: reply.createdAt }];
    return carriesOver(part) ? [] : [part];
  }),
});

const progressAfter = ({ parts }: ChatMessage): ChatProgress => {
  switch (parts.at(-1)?._tag) {
    case "Failed":
      return { status: "failed", unread: true };
    case "Interrupted":
      return { status: "interrupted", unread: true };
    case "Stopped":
      return caughtUp;
    default:
      return { status: "idle", unread: true };
  }
};

const replyStatusOf = (pending: ReadonlyArray<Approval>): ChatStatus => {
  if (pending.length === 0) return "replying";
  return pending.every(({ action }) => action._tag === "Questions") ? "asking" : "waiting";
};

const withUnsavedNotice = (reply: ChatMessage): ChatMessage => ({
  ...reply,
  parts: [...reply.parts, { _tag: "Failed", message: UNSAVED }],
});

const toolStarted = (step: StartedStep, title: StepTitle, action: AgentActionKind): DraftChange => ({
  _tag: "ToolStarted",
  ...Struct.pick(step, ["id", "startedBy"]),
  title,
  action,
});

interface ReplyContext {
  readonly toolkit: AgentToolkit;
  readonly endings: ReadonlyMap<string, StepEnding>;
  readonly titleOf: (action: AgentAction) => Effect.Effect<StepTitle>;
  readonly keepEdits: (edits: ReadonlyArray<FileEdit>) => Effect.Effect<ReadonlyArray<EditedFile>>;
  readonly hideSecrets: (text: string) => string;
}

const changeOf = (
  event: Exclude<
    AgentTurnEvent,
    {
      readonly _tag:
        | "SessionOpened"
        | "ContextMeasured"
        | "ImageGenerated"
        | "MessageReceived"
        | "ToolRunning";
    }
  >,
  now: number,
  { toolkit, endings, titleOf, keepEdits, hideSecrets }: ReplyContext,
): Effect.Effect<DraftChange | null> => {
  switch (event._tag) {
    case "ActionStarted":
      return Effect.map(titleOf(event.action), (title) => toolStarted(event, title, event.action._tag));
    case "ToolStarted":
      return Effect.map(toolkit.step(event.name, event.input), (step) => {
        if (!step) return null;
        return step._tag === "Page"
          ? { _tag: "PageStarted", id: event.id, title: step.title }
          : toolStarted(event, step.title, step.action);
      });
    case "WebLookupStarted":
      return Effect.succeed(toolStarted(event, webLookupTitle(event.lookup), "Web"));
    case "WebLookupFinished":
      return Effect.succeed({
        _tag: "ToolFinished",
        id: event.id,
        at: now,
        status: "done",
        title: webLookupTitle(event.lookup),
      });
    case "ToolFinished": {
      const { edits, failed, error, ...rest } = event;
      const status = failed ? (endings.get(event.id) ?? "failed") : "done";
      const finished = {
        ...rest,
        at: now,
        status,
        ...(status === "failed" && error ? { error: stepErrorOf(error, hideSecrets) } : {}),
      } as const;
      return edits.length === 0
        ? Effect.succeed(finished)
        : Effect.map(keepEdits(edits), (kept) => ({ ...finished, edits: kept }));
    }
    case "ThinkingStarted":
    case "ThinkingFinished":
      return Effect.succeed({ ...event, at: now });
    case "SubagentStarted":
      return Effect.succeed({ ...event, startedAt: now });
    case "SubagentFinished": {
      const { report, ...finished } = event;
      return Effect.succeed({
        ...finished,
        endedAt: now,
        ...(report ? { report: limitLength(report, REPORT_LIMIT) } : {}),
      });
    }
    case "ImageFailed":
      return Effect.succeed({
        _tag: "ImageFinished",
        id: event.id,
        state: { _tag: "Failed", message: event.message },
      });
    default:
      return Effect.succeed(event);
  }
};

const textContent = (text: string) => Effect.succeed<AgentContent>({ _tag: "Text", text });

const partsOf = (text: string, images: ReadonlyArray<StoredImage>): ReadonlyArray<MessagePart> => [
  ...images.map((image): MessagePart => ({
    _tag: "Image",
    id: image.file,
    state: { _tag: "Ready", ...image },
  })),
  ...(text === "" ? [] : [{ _tag: "Text" as const, text }]),
];

const countMarked = (hunks: ReadonlyArray<Hunk>, mark: "+" | "-") =>
  Arr.reduce(hunks, 0, (total, hunk) => total + Arr.countBy(hunk, (line) => line.startsWith(mark)));

type PromptMessage = Pick<ChatMessage, "parts">;

type RunTurn = AgentProviderDriver["respond"];

const textPrompt = (text: string): PromptMessage => ({ parts: [{ _tag: "Text", text }] });

const promptsForNewSession = (messages: ReadonlyArray<ChatMessage>): ReadonlyArray<PromptMessage> => {
  const answered = messages.slice(0, messages.findLastIndex(isFromAgent) + 1);
  return [
    ...(answered.length > 0 ? [textPrompt(handoffOf(answered))] : []),
    ...undeliveredUpdates(messages),
    ...messages.slice(answered.length).filter(({ role }) => role === "user"),
  ];
};

type PreparedChat = StoredChat & { readonly chat: ReadyChat };

interface Published {
  readonly chatId: ChatId;
  readonly event: ChatEvent;
}

type ReportedUpdate = ProcessEnded | GenerationEnded;

export class Chats extends Context.Service<
  Chats,
  {
    readonly list: Effect.Effect<ReadonlyArray<ChatSummary>>;
    readonly get: (id: ChatId) => Effect.Effect<ChatDetail, ChatNotFound>;
    readonly start: (
      projectId: ProjectId,
      prompt: ChatPrompt,
      model: ModelChoice,
      base: string | null,
    ) => Effect.Effect<Chat, ProjectNotFound | ModelUnavailable | ChatPromptError, CurrentActor>;
    readonly access: Effect.Effect<AgentAccess>;
    readonly setAccess: (access: AgentAccess) => Effect.Effect<void, never, CurrentActor>;
    readonly answerApproval: (
      id: ChatId,
      approvalId: string,
      answer: ApprovalAnswer,
    ) => Effect.Effect<void, never, CurrentActor>;
    readonly provideSecrets: (
      chatId: ChatId,
      approvalId: string,
      secrets: ProvidedSecrets,
    ) => Effect.Effect<void, never, CurrentActor>;
    readonly answerQuestions: (
      chatId: ChatId,
      approvalId: string,
      answers: QuestionAnswers,
    ) => Effect.Effect<void, never, CurrentActor>;
    readonly stopProcess: (id: ChatId, processId: string) => Effect.Effect<void, never, CurrentActor>;
    readonly dismissProcess: (id: ChatId, processId: string) => Effect.Effect<void>;
    readonly processOutput: (id: ChatId, processId: string) => Effect.Effect<ProcessOutput | null>;
    readonly hasRunningProcesses: (ids: ReadonlyArray<ChatId>) => Effect.Effect<boolean>;
    readonly send: (
      id: ChatId,
      prompt: ChatPrompt,
      model: ModelChoice,
      steer: boolean,
    ) => Effect.Effect<Chat, ChatSendError | ChatPromptError, CurrentActor>;
    readonly sendQueued: (id: ChatId, messageId: string) => Effect.Effect<void, ChatSendError, CurrentActor>;
    readonly removeQueued: (id: ChatId, messageId: string) => Effect.Effect<boolean, never, CurrentActor>;
    readonly resumeQueue: (id: ChatId) => Effect.Effect<void, ChatSendError, CurrentActor>;
    readonly edit: (
      id: ChatId,
      messageId: string,
      prompt: ChatPrompt,
      model: ModelChoice,
    ) => Effect.Effect<void, ChatSendError | ChatPromptError, CurrentActor>;
    readonly rewind: (
      id: ChatId,
      messageId: string,
    ) => Effect.Effect<void, ChatNotFound | RewindFailed, CurrentActor>;
    readonly retrySetup: (id: ChatId) => Effect.Effect<void, ChatSendError | ChatBusy, CurrentActor>;
    readonly continueReply: (id: ChatId) => Effect.Effect<void, ChatSendError | ChatBusy, CurrentActor>;
    readonly continueFresh: (id: ChatId) => Effect.Effect<void, ChatSendError | ChatBusy, CurrentActor>;
    readonly compact: (id: ChatId) => Effect.Effect<void, ChatSendError | ChatBusy, CurrentActor>;
    readonly rename: (id: ChatId, title: string) => Effect.Effect<Chat, ChatNotFound, CurrentActor>;
    readonly stop: (id: ChatId) => Effect.Effect<void, ChatNotFound, CurrentActor>;
    readonly findUnsaved: (ids: ReadonlyArray<ChatId>) => Effect.Effect<ReadonlyArray<ChatId>>;
    readonly remove: (
      ids: ReadonlyArray<ChatId>,
      discard: ReadonlyArray<ChatId>,
    ) => Effect.Effect<RemovedChats, never, CurrentActor>;
    readonly removeProject: (
      id: ProjectId,
      discard: ReadonlyArray<ChatId>,
    ) => Effect.Effect<RemovedChats, ProjectNotFound, CurrentActor>;
    readonly edits: (id: ChatId, messageId: string, file: EntryRef) => Effect.Effect<ReadonlyArray<Hunk>>;
    readonly markRead: (ids: ReadonlyArray<ChatId>) => Effect.Effect<void>;
    readonly listChanges: Stream.Stream<void>;
    readonly watch: (id: ChatId, historyRevision: number | null) => Stream.Stream<ChatEvent, ChatNotFound>;
    readonly reportMerge: (id: ChatId, merge: PullRequestMerged) => Effect.Effect<boolean>;
    readonly settledTurns: Stream.Stream<AgentProviderId>;
    readonly activity: Stream.Stream<Activity>;
    readonly holdWork: Effect.Effect<Activity>;
    readonly releaseWork: Effect.Effect<void>;
    readonly shutDown: (resume: boolean) => Effect.Effect<void>;
  }
>()("@starlight/core/Chats") {
  static readonly layer = Layer.effect(Chats)(
    Effect.gen(function* () {
      const store = yield* ChatStore;
      const heldWork = yield* HeldWorkStore;
      const projects = yield* Projects;
      const agentTools = yield* AgentTools;
      const approvals = yield* Approvals;
      const stepEndings = yield* StepEndings;
      const processes = yield* Processes;
      const generations = yield* Generations;
      const workspaces = yield* AgentWorkspaces;
      const files = yield* ChatFiles;
      const images = yield* ChatImages;
      const pages = yield* ChatPages;
      const cleanups = yield* Cleanups;
      const worktrees = yield* Worktrees;
      const copyHeads = yield* CopyHeads;
      const titles = yield* ChatTitles;
      const suggestions = yield* MessageSuggestions;
      const drivers = yield* AgentProviderDrivers;
      const audit = yield* AuditLog;
      const ids = yield* IdGenerator;
      const events = yield* PubSub.unbounded<Published>();
      const listed = yield* PubSub.sliding<void>(1);
      const settled = yield* PubSub.unbounded<AgentProviderId>();
      const turns = yield* FiberMap.make<ChatId>();
      const advances = yield* FiberSet.make();
      const runningQueues = new Set<ChatId>();
      const steeringIds = new Map<ChatId, Set<string>>();
      const inboxes = new Map<ChatId, Queue.Queue<NewMessage>>();
      const drafts = new Map<ChatId, Draft>();
      const turnClocks = new Map<ChatId, TurnClock>();
      const pendingUpdates = new Map<ChatId, Map<string, ReportedUpdate>>();
      const automaticReplies = makeAutomaticReplies();
      const heldReplies = new Map<ChatId, ReadonlyArray<ProcessEnded>>();
      let holding = false;
      const unsaved = new Map<ChatId, ChatMessage>();
      const rewoundPeriods = makeRewoundPeriods();
      const retries = yield* FiberMap.make<ChatId>();
      const namings = yield* FiberMap.make<ChatId>();
      const unnamedCopies = new Map<ChatId, Deferred.Deferred<ProjectId>>();
      const exclusively = yield* makeKeyedLimit<ChatId>(1);
      const exclusivelyInProject = yield* makeKeyedLimit<ProjectId>(1);
      const withTitleHeld = yield* makeKeyedLimit<ChatId>(1);

      const publish = (chatId: ChatId, event: ChatEvent) => PubSub.publish(events, { chatId, event });
      const listChanged = PubSub.publish(listed, undefined);
      const titleChanged = (id: ChatId, title: string) =>
        Effect.andThen(publish(id, { _tag: "TitleChanged", title }), listChanged);

      const find = (id: ChatId) =>
        Effect.flatMap(store.find(id), (found) =>
          Option.isSome(found) ? Effect.succeed(found.value) : Effect.fail(new ChatNotFound({ chatId: id })),
        );

      const driverFor = ({ provider }: ModelChoice) =>
        Effect.fromNullishOr(drivers.get(provider)).pipe(
          Effect.mapError(() => new ModelUnavailable({ provider })),
        );

      const message = (id: string, role: ChatMessage["role"], parts: ChatMessage["parts"]) =>
        Effect.map(Clock.currentTimeMillis, (createdAt): ChatMessage => ({
          id,
          role,
          parts,
          startedAt: null,
          createdAt,
          startsTurn: false,
          turnTiming: null,
        }));

      const replyFrom = ({ id, parts, startedAt }: Draft) =>
        Effect.map(message(id, "assistant", parts), (reply): ChatMessage => ({ ...reply, startedAt }));

      const dropDraft = (chatId: ChatId) => {
        drafts.delete(chatId);
        turnClocks.delete(chatId);
      };

      const failureOf = (cause: Cause.Cause<unknown>): Ending => {
        const { message, contextFull } = AgentTurnFailed.from(Cause.squash(cause));
        return { _tag: "Failed", message, ...(contextFull && { contextFull }) };
      };

      const isSteering = (chatId: ChatId, messageId: string) =>
        steeringIds.get(chatId)?.has(messageId) ?? false;

      const dropSteer = (chatId: ChatId, messageId: string) => {
        const steering = steeringIds.get(chatId);
        if (steering?.delete(messageId) && steering.size === 0) steeringIds.delete(chatId);
      };

      const queuedIn = (id: ChatId) =>
        Effect.map(store.queue(id), (queued) =>
          queued.toSorted((a, b) => Number(isSteering(id, b.id)) - Number(isSteering(id, a.id))),
        );

      const queueOf = (chatId: ChatId) =>
        Effect.map(queuedIn(chatId), (queued): ChatQueue => ({
          messages: queued.map(({ id, parts }) => ({
            id,
            role: "user",
            parts,
            steering: isSteering(chatId, id),
          })),
          paused: !runningQueues.has(chatId),
        }));

      const publishQueue = (id: ChatId) =>
        Effect.gen(function* () {
          const queue = yield* queueOf(id);
          if (queue.messages.length === 0) runningQueues.delete(id);
          yield* publish(id, { _tag: "QueueChanged", queue });
        });

      const pauseQueue = (id: ChatId) =>
        Effect.suspend(() => {
          const wasRunning = runningQueues.delete(id);
          const wasSteering = steeringIds.delete(id);
          return wasRunning || wasSteering
            ? Effect.ignoreCause(publishQueue(id), { log: true })
            : Effect.void;
        });

      const saveUnsaved = (chatId: ChatId) =>
        Effect.gen(function* () {
          const reply = unsaved.get(chatId);
          if (!reply) return;
          yield* store.append(chatId, reply, progressAfter(reply));
          unsaved.delete(chatId);
          yield* publish(chatId, { _tag: "MessageChanged", message: reply });
          yield* listChanged;
        });

      const retryUnsaved = (chatId: ChatId) =>
        FiberMap.run(
          retries,
          chatId,
          saveUnsaved(chatId).pipe(Effect.sandbox, Effect.retry(Schedule.spaced(SAVE_INTERVAL))),
        );

      const addUpdate = Effect.fnUntraced(function* (
        chatId: ChatId,
        id: string,
        update: UpdatePart,
        progress: ChatProgress | null,
      ) {
        const added = yield* message(id, "assistant", [update]);
        yield* store.append(chatId, added, progress);
        yield* publish(chatId, { _tag: "MessageChanged", message: added });
        yield* listChanged;
      });

      const addUpdateAfterTurn = (chatId: ChatId, id: string, update: UpdatePart) => {
        const isNews =
          update._tag !== "ProcessEnded" ||
          update.ending._tag === "Finished" ||
          update.ending._tag === "Failed";
        return addUpdate(chatId, id, update, isNews ? { status: null, unread: true } : null);
      };

      const finish = (chatId: ChatId, provider: AgentProviderId, ending: Ending | null) =>
        Effect.gen(function* () {
          const draft = drafts.get(chatId);
          if (!draft) return [];
          const ended = endReply(yield* replyFrom(draft), ending);
          const turnTiming = turnClocks.get(chatId)?.stop(ended.createdAt) ?? null;
          const reply: ChatMessage = { ...ended, turnTiming };
          const saved = yield* Effect.exit(store.append(chatId, reply, progressAfter(reply)));
          const updates = pendingUpdates.get(chatId) ?? new Map<string, ReportedUpdate>();
          dropDraft(chatId);
          inboxes.delete(chatId);
          pendingUpdates.delete(chatId);
          if (Exit.isSuccess(saved)) {
            yield* publish(chatId, { _tag: "MessageChanged", message: reply });
          } else {
            unsaved.set(chatId, reply);
            yield* Effect.logError("A reply could not be saved", saved.cause);
            yield* publish(chatId, { _tag: "MessageChanged", message: withUnsavedNotice(reply) });
            yield* retryUnsaved(chatId);
          }
          yield* Effect.forEach(updates, ([id, update]) =>
            Effect.ignoreCause(addUpdateAfterTurn(chatId, id, update), { log: true }),
          );
          yield* listChanged;
          yield* PubSub.publish(settled, provider);
          return [...updates.values()].filter((update) => update._tag === "ProcessEnded");
        }).pipe(Effect.uninterruptible);

      const saveWhileUnfinished = (id: ChatId) => {
        let saved: Draft | undefined;
        const save = Effect.gen(function* () {
          const draft = drafts.get(id);
          if (!draft || draft === saved) return;
          yield* store.saveUnfinished(id, yield* replyFrom(draft));
          saved = draft;
        }).pipe(Effect.ignoreCause({ log: true }));
        return save.pipe(Effect.repeat(Schedule.spaced(SAVE_INTERVAL)), Effect.ensuring(save));
      };

      const changeDraft = (chatId: ChatId, requested: ReadonlyArray<DraftChange>) =>
        Effect.flatMap(Clock.currentTimeMillis, (now) => {
          const current = drafts.get(chatId);
          if (!current) return Effect.void;
          const changed = applyDraftChanges(current, requested);
          const timing = turnClocks.get(chatId)?.update(changed, approvals.pending(chatId), now) ?? [];
          const changes = [...requested, ...timing];
          if (changes.length === 0) return Effect.void;
          const draft = timing.length === 0 ? changed : applyDraftChanges(current, changes);
          drafts.set(chatId, draft);
          return publish(chatId, { _tag: "DraftChanged", id: draft.id, revision: draft.revision, changes });
        });

      const updateTurnClock = (chatId: ChatId) => changeDraft(chatId, []);

      const startDraft = (chatId: ChatId, empty: Draft, change: DraftChange) =>
        Effect.suspend(() => {
          const draft = applyDraftChanges(empty, [change]);
          drafts.set(chatId, draft);
          return publish(chatId, { _tag: "DraftStarted", messages: [], draft });
        });

      const receive = Effect.fnUntraced(function* (chatId: ChatId, messageId: string) {
        const update = pendingUpdates.get(chatId)?.get(messageId);
        if (update) {
          pendingUpdates.get(chatId)?.delete(messageId);
          return yield* changeDraft(chatId, [update]);
        }
        const received = (yield* store.queue(chatId)).find(({ id }) => id === messageId);
        const draft = drafts.get(chatId);
        if (!received || !draft) return;
        const carried = draft.parts.filter(carriesOver);
        const reply = endReply(continueBelow(yield* replyFrom(draft)), null);
        const prompt = yield* message(messageId, "user", received.parts);
        const splits = reply.parts.length > 0;
        const messages = splits ? [reply, prompt] : [prompt];
        yield* Effect.forEach(messages, (each) => store.append(chatId, each, caughtUp));
        dropSteer(chatId, messageId);
        automaticReplies.reset(chatId);
        const next: Draft = {
          ...draft,
          ...(splits && {
            id: yield* ids.next,
            revision: 0,
            startedAt: prompt.createdAt,
            parts: carried,
          }),
          steeredIds: [...draft.steeredIds, messageId],
        };
        drafts.set(chatId, next);
        yield* publish(chatId, { _tag: "DraftStarted", messages, draft: next });
        yield* publishQueue(chatId);
      }, Effect.uninterruptible);

      const keepImage = (chatId: ChatId, id: string, content: Uint8Array) =>
        images.add(chatId, content).pipe(
          Effect.map((file): ImageState => ({ _tag: "Ready", file })),
          Effect.tapError((error) => Effect.logError("A generated image could not be saved", error)),
          Effect.orElseSucceed((): ImageState => ({ _tag: "Failed", message: IMAGE_UNSAVED })),
          Effect.flatMap((state) => changeDraft(chatId, [{ _tag: "ImageFinished", id, state }])),
          Effect.uninterruptible,
        );

      const trackSetup =
        (chatId: ChatId, base: string): TrackStep =>
        (step, work) =>
          Effect.flatMap(ids.next, (id) => {
            turnClocks.get(chatId)?.beginTool(id);
            return changeDraft(chatId, [
              { _tag: "ToolStarted", id, title: setupTitle(step, base), action: "Setup" },
            ]).pipe(
              Effect.andThen(work),
              Effect.onExit((exit) =>
                Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause)
                  ? Effect.void
                  : Effect.flatMap(Clock.currentTimeMillis, (at) =>
                      changeDraft(chatId, [
                        { _tag: "ToolFinished", id, at, status: Exit.isSuccess(exit) ? "done" : "failed" },
                      ]),
                    ),
              ),
            );
          });

      const replaceTitle = (id: ChatId, previous: string, title: string) =>
        withTitleHeld(
          id,
          Effect.gen(function* () {
            if (yield* store.replaceTitle(id, previous, title)) yield* titleChanged(id, title);
          }).pipe(Effect.uninterruptible),
        );

      const startNaming = Effect.fnUntraced(function* (
        { chat: { id, title }, pendingBase }: StoredChat,
        text: string,
        model: ModelChoice,
      ) {
        const naming = yield* titles.naming;
        if (!naming.enabled || text.trim() === "") return;
        const copy = yield* Deferred.make<ProjectId>();
        if (pendingBase !== null) unnamedCopies.set(id, copy);
        const nameChat = Effect.gen(function* () {
          const names = yield* titles.suggest(naming, text, model);
          if (Option.isSome(names)) yield* replaceTitle(id, title, names.value.title);
          if (pendingBase === null) return;
          const branch = Option.isSome(names) ? names.value.branch : title;
          const copyId = yield* Deferred.await(copy);
          yield* worktrees.nameBranch(copyId, branch).pipe(Effect.ensuring(listChanged));
        });
        yield* FiberMap.run(namings, id, Effect.ignoreCause(nameChat, { log: true }));
      });

      const stopNaming = (id: ChatId) =>
        Effect.suspend(() => {
          unnamedCopies.delete(id);
          return FiberMap.remove(namings, id);
        });

      const prepare = Effect.fnUntraced(function* (stored: StoredChat) {
        const { chat } = stored;
        const { id, projectId, title } = chat;
        if (chat.workingProjectId !== null)
          return { ...stored, chat: { ...chat, workingProjectId: chat.workingProjectId } };
        const base = yield* Effect.orDie(Effect.fromNullishOr(stored.pendingBase));
        const unnamedCopy = unnamedCopies.get(id);
        const workingProjectId = yield* worktrees.add({
          projectId,
          chatId: id,
          base,
          name: unnamedCopy ? null : title,
          track: trackSetup(id, base),
          onCreated: Effect.fnUntraced(function* (copy) {
            unnamedCopies.delete(id);
            if (unnamedCopy) yield* Deferred.succeed(unnamedCopy, copy);
            yield* publishSnapshot(id);
            yield* listChanged;
          }),
        });
        return { ...stored, chat: { ...chat, workingProjectId } };
      });

      const contentOf = (chatId: ChatId, messages: ReadonlyArray<PromptMessage>) =>
        Effect.all(
          messages.flatMap(({ parts }) => [
            ...imagesIn(parts).flatMap(({ file }, index) => [
              textContent(`${imageLabel(index)}:`),
              images.readForAgent(chatId, file),
            ]),
            ...parts.flatMap((part) => {
              if (isUpdatePart(part)) return [textContent(updateText(part))];
              if (part._tag !== "Text") return [];
              return [textContent(labelImageReferences(part.text))];
            }),
          ]),
          { concurrency: READ_CONCURRENCY },
        );

      const setContext = (id: ChatId, context: ContextSize | null) =>
        store
          .saveContext(id, context)
          .pipe(
            Effect.andThen(publish(id, { _tag: "ContextChanged", context })),
            Effect.ignoreCause({ log: true }),
          );

      const respond = (
        { chat, session, context }: PreparedChat,
        run: RunTurn,
        turnId: string,
        messages: ReadonlyArray<PromptMessage>,
        model: ModelChoice,
        steers: Queue.Dequeue<NewMessage>,
      ) => {
        const { id, projectId, workingProjectId } = chat;
        const paths = projects
          .pathsIn(workingProjectId)
          .pipe(Effect.orElseSucceed((): ((ref: EntryRef) => string | null) => () => null));
        const titleOf = (action: AgentAction) =>
          Effect.map(paths, (pathOf) => actionTitle(action, (ref) => pathOf(ref) !== null));
        const keepEdits = Effect.fnUntraced(function* (edits: ReadonlyArray<FileEdit>) {
          const pathOf = yield* paths;
          const replyId = drafts.get(id)?.id;
          if (replyId !== undefined)
            yield* Effect.ignoreCause(store.addEdits(id, replyId, edits), { log: true });
          return edits.map(({ ref, hunks }): EditedFile => ({
            ref,
            path: pathOf(ref) ?? ref.id,
            added: countMarked(hunks, "+"),
            removed: countMarked(hunks, "-"),
          }));
        });
        const history = Effect.gen(function* () {
          const saved = yield* store.messages(id);
          const draft = drafts.get(id);
          return draft ? [...saved, yield* replyFrom(draft)] : saved;
        });
        const received = new Set<string>();
        return Effect.gen(function* () {
          const endings = yield* stepEndings.track(id);
          const workspace = yield* workspaces.open(chat);
          const tools = yield* agentTools.forChat({
            id,
            provider: chat.provider,
            projectId,
            workingProjectId,
            directory: Option.map(workspace, ({ directory }) => directory),
            messages: history,
            pages: yield* pages.forTurn(id, {
              pages: Effect.map(history, (all) =>
                all.flatMap(({ parts }) => parts.filter((part) => part._tag === "Page")),
              ),
              onShow: (pageId, page) => changeDraft(id, [{ _tag: "PageShown", id: pageId, page }]),
            }),
            isReplyPending: (chatId) => drafts.has(chatId) || unsaved.has(chatId),
            generate: (server, jobs) =>
              Effect.flatMap(generations.start(id, server, jobs), (started) => changeDraft(id, started)),
          });
          const ask = askQuestions(approvals, id, (change) => changeDraft(id, [change]));
          const toolkit: AgentToolkit = { ...tools, ask };
          const replyContext: ReplyContext = {
            toolkit,
            endings,
            titleOf,
            keepEdits,
            hideSecrets: (text) => processes.hideSecrets(id, text),
          };
          const prompt = yield* contentOf(id, messages);
          const nextSteer = Effect.flatMap(Queue.take(steers), (message) =>
            Effect.map(contentOf(id, [message]), (content) => ({ id: message.id, content })),
          );
          yield* run({
            turnId,
            prompt,
            session,
            context,
            model,
            toolkit,
            workspace,
            suggests: yield* suggestions.enabled,
            nextSteer,
          }).pipe(
            Stream.tap((event) =>
              Effect.sync(() => {
                if (event._tag === "MessageReceived") received.add(event.id);
              }),
            ),
            Stream.groupedWithin(BATCH_SIZE, BATCH_WINDOW),
            Stream.runForEach((events) =>
              Effect.gen(function* () {
                const changes: Array<DraftChange> = [];
                let newContext: ContextSize | null | undefined;
                for (const event of events) {
                  const now = yield* Clock.currentTimeMillis;
                  if (event._tag === "SessionOpened") {
                    yield* store.saveSession(id, event.session);
                    if (drafts.get(id)?.parts.some(isStartingFresh)) {
                      yield* changeDraft(id, [{ _tag: "FreshContext", status: "done" }]);
                      newContext = null;
                    }
                  } else if (event._tag === "ContextMeasured") {
                    const { _tag, ...size } = event;
                    newContext = { ...size, measuredAt: now };
                  } else if (event._tag === "ToolRunning") {
                    turnClocks.get(id)?.beginTool(event.id);
                  } else if (event._tag === "ImageGenerated") {
                    yield* changeDraft(id, changes.splice(0));
                    yield* keepImage(id, event.id, event.content);
                  } else if (event._tag === "MessageReceived") {
                    yield* changeDraft(id, changes.splice(0));
                    yield* receive(id, event.id);
                  } else {
                    if (event._tag === "Compaction" && event.status === "done") newContext = null;
                    const change = yield* changeOf(event, now, replyContext);
                    if (change) appendChange(changes, change);
                  }
                }
                yield* changeDraft(id, changes);
                if (newContext !== undefined) yield* setContext(id, newContext);
              }),
            ),
          );
        }).pipe(
          Effect.scoped,
          Effect.ensuring(
            Effect.suspend(() =>
              Effect.forEach(received, (messageId) =>
                Effect.ignoreCause(receive(id, messageId), { log: true }),
              ),
            ),
          ),
        );
      };

      const suggestAfter = (chatId: ChatId, messageId: string, provider: AgentProviderId) =>
        Effect.gen(function* () {
          const { session } = yield* find(chatId);
          const suggest = drivers.get(provider)?.suggest;
          if (!suggest || Option.isNone(session)) return;
          yield* suggestions.request(chatId, messageId, suggest(session.value));
        }).pipe(Effect.ignoreCause({ log: true }));

      const complete = (chatId: ChatId, provider: AgentProviderId) =>
        Effect.suspend(() => {
          const replyId = drafts.get(chatId)?.id;
          const finished = finish(chatId, provider, null);
          return replyId === undefined
            ? finished
            : Effect.tap(finished, () => suggestAfter(chatId, replyId, provider));
        });

      const takeTurn = (
        stored: StoredChat,
        run: RunTurn,
        turnId: string,
        messages: ReadonlyArray<PromptMessage>,
        model: ModelChoice,
        steers: Queue.Dequeue<NewMessage>,
      ) => {
        const { id } = stored.chat;
        return prepare(stored).pipe(
          Effect.flatMap((prepared) => respond(prepared, run, turnId, messages, model, steers)),
          Effect.raceFirst(saveWhileUnfinished(id)),
          Effect.andThen(complete(id, model.provider)),
          Effect.flatMap((updates) => advance(id, updates)),
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.failCause(cause)
              : Effect.andThen(pauseQueue(id), finish(id, model.provider, failureOf(cause))),
          ),
        );
      };

      const whileIdle = <A, E, R>(id: ChatId, act: (stored: StoredChat) => Effect.Effect<A, E, R>) =>
        exclusively(
          id,
          Effect.gen(function* () {
            if (drafts.has(id)) return yield* new ChatBusy({ chatId: id });
            return yield* act(yield* findReady(id));
          }),
        );

      const requireProvider = ({ provider }: Chat, model: ModelChoice) =>
        provider === model.provider
          ? Effect.void
          : Effect.fail(new ModelUnavailable({ provider: model.provider }));

      const findFor = Effect.fnUntraced(function* (id: ChatId, model: ModelChoice) {
        const stored = yield* findReady(id);
        yield* requireProvider(stored.chat, model);
        return stored;
      });

      const removeFilesOf = (id: ChatId, messages: ReadonlyArray<Pick<NewMessage, "parts">>) =>
        files.remove(
          id,
          messages.flatMap(({ parts }) => filesIn(parts)),
        );

      const savedChoice = ({ provider, model, effort }: Chat) =>
        model === null
          ? Effect.fail(new ModelUnavailable({ provider }))
          : Effect.succeed<ModelChoice>({ provider, model, effort });

      const startTurn = Effect.fnUntraced(function* (
        stored: StoredChat,
        run: RunTurn,
        model: ModelChoice,
        prompt: ChatMessage | null,
        begin: (draft: Draft) => Effect.Effect<ReadonlyArray<PromptMessage>, never, CurrentActor>,
      ) {
        const chatId = stored.chat.id;
        yield* suggestions.forget(chatId);
        const queued = steeringIds.has(chatId) ? yield* store.queue(chatId) : [];
        const startedAt = prompt?.createdAt ?? (yield* Clock.currentTimeMillis);
        const draft: Draft = {
          id: yield* ids.next,
          revision: 0,
          startedAt,
          thinkingSince: null,
          parts: [],
          steeredIds: [],
        };
        const turnId = yield* ids.next;
        drafts.set(chatId, draft);
        turnClocks.set(chatId, makeTurnClock(startedAt));
        const messages = yield* saveUnsaved(chatId).pipe(
          Effect.andThen(store.startTurn(chatId, turnId, prompt)),
          Effect.andThen(begin(draft)),
          Effect.tap(listChanged),
          Effect.onError(() => {
            dropDraft(chatId);
            return listChanged;
          }),
        );
        const inbox = yield* Queue.unbounded<NewMessage>();
        yield* Queue.offerAll(
          inbox,
          queued.filter((each) => isSteering(chatId, each.id)),
        );
        inboxes.set(chatId, inbox);
        yield* FiberMap.run(turns, chatId, takeTurn(stored, run, turnId, messages, model, inbox));
        return { ...stored.chat, model: model.model, effort: model.effort };
      });

      const deliver = Effect.fnUntraced(function* (
        stored: StoredChat,
        driver: AgentProviderDriver,
        { id, parts }: NewMessage,
        model: ModelChoice,
      ) {
        const prompt: ChatMessage = { ...(yield* message(id, "user", parts)), startsTurn: true };
        return yield* startTurn(
          stored,
          driver.respond,
          model,
          prompt,
          Effect.fnUntraced(function* (draft) {
            const chatId = stored.chat.id;
            automaticReplies.reset(chatId);
            dropSteer(chatId, id);
            yield* audit.record({ actor: yield* CurrentActor, action: "SendMessage", target: chatId });
            yield* publish(chatId, { _tag: "DraftStarted", messages: [prompt], draft });
            const messages = yield* store.messages(chatId);
            return Option.isSome(stored.session)
              ? [...undeliveredUpdates(messages), prompt]
              : promptsForNewSession(messages);
          }),
        );
      });

      const replyTo: (
        id: ChatId,
        causes: ReadonlyArray<ProcessEnded>,
      ) => Effect.Effect<void, ChatNotFound | ModelUnavailable> = Effect.fnUntraced(function* (id, causes) {
        if (causes.length === 0 || drafts.has(id)) return;
        if (holding) {
          heldReplies.set(id, [...(heldReplies.get(id) ?? []), ...causes]);
          return;
        }
        const stored = yield* find(id);
        const { provider, model, effort } = stored.chat;
        if (model === null || Option.isNone(stored.session) || stored.pendingRewind !== null) return;
        const messages = yield* store.messages(id);
        if (findContextFull(messages)) return;
        const choice: ModelChoice = { provider, model, effort };
        const driver = yield* driverFor(choice);
        const updates = undeliveredUpdates(messages);
        if (updates.length === 0 || !automaticReplies.claim(id, causes)) return;
        const actor = { _tag: "Agent", id: provider } as const;
        yield* startTurn(
          stored,
          driver.respond,
          choice,
          null,
          Effect.fnUntraced(function* (draft) {
            yield* audit.record({ actor, action: "ReplyToProcesses", target: id });
            yield* publish(id, { _tag: "DraftStarted", messages: [], draft });
            return updates;
          }),
        ).pipe(Effect.provideService(CurrentActor, actor));
      });

      const deliverUpdate = (
        chatId: ChatId,
        update: ReportedUpdate,
        startedAt: number,
        afterTurn: Effect.Effect<void, ChatNotFound | ModelUnavailable>,
      ) =>
        exclusively(
          chatId,
          Effect.gen(function* () {
            if (rewoundPeriods.includes(chatId, startedAt) || Option.isNone(yield* store.find(chatId)))
              return false;
            const id = yield* ids.next;
            const inbox = inboxes.get(chatId);
            if (inbox) {
              pendingUpdates.set(chatId, new Map(pendingUpdates.get(chatId)).set(id, update));
              yield* Queue.offer(inbox, { id, parts: [update] });
            } else {
              yield* addUpdateAfterTurn(chatId, id, update);
              yield* afterTurn;
            }
            return true;
          }),
        );

      const reportEnding = ({ chatId, update }: EndedProcess) =>
        deliverUpdate(
          chatId,
          update,
          update.startedAt,
          update.ending._tag === "Interrupted"
            ? Effect.void
            : rewoundPeriods.unlessRewound(chatId, replyTo(chatId, [update])),
        );

      const reportGeneration = (ended: EndedGeneration) =>
        deliverUpdate(ended.chatId, ended.update, ended.update.startedAt, Effect.void).pipe(
          Effect.flatMap((delivered) => (delivered ? Effect.void : generations.discard(ended))),
        );

      const compose = Effect.fnUntraced(function* (chatId: ChatId, prompt: ChatPrompt) {
        const added = yield* images.addFromUser(chatId, prompt.images);
        return { id: yield* ids.next, parts: partsOf(prompt.text, added) } satisfies NewMessage;
      });

      const sendNow = Effect.fnUntraced(function* (id: ChatId, message: NewMessage, model: ModelChoice) {
        const stored = yield* findFor(id, model);
        yield* store.saveModel(id, model);
        return yield* deliver(stored, yield* driverFor(model), message, model);
      });

      const sendQueuedNow = (id: ChatId, queued: StoredQueuedMessage) =>
        sendNow(id, queued, queued.model).pipe(
          Effect.andThen(publishQueue(id)),
          Effect.onError(() => pauseQueue(id)),
        );

      const sendNext = (id: ChatId): Effect.Effect<void, ChatSendError> =>
        Effect.gen(function* () {
          const canAdvance = steeringIds.has(id) || (runningQueues.has(id) && !holding);
          if (drafts.has(id) || !canAdvance) return;
          yield* findReady(id);
          const [next] = yield* queuedIn(id);
          if (next) yield* Effect.provideService(sendNow(id, next, next.model), CurrentActor, next.actor);
          yield* publishQueue(id);
        }).pipe(Effect.onError(() => pauseQueue(id)));

      const advanceQueue = (id: ChatId) => Effect.andThen(publishQueue(id), sendNext(id));

      const advance = (id: ChatId, causes: ReadonlyArray<ProcessEnded>) =>
        FiberSet.run(
          advances,
          exclusively(
            id,
            rewoundPeriods.unlessRewound(id, Effect.andThen(sendNext(id), replyTo(id, causes))),
          ).pipe(Effect.ignoreCause({ log: true })),
        );

      const continueWith = (
        stored: StoredChat,
        begin: (draft: Draft) => Effect.Effect<ReadonlyArray<PromptMessage>, never, CurrentActor>,
      ) =>
        Effect.gen(function* () {
          const { id } = stored.chat;
          const choice = yield* savedChoice(stored.chat);
          const driver = yield* driverFor(choice);
          automaticReplies.reset(id);
          runningQueues.add(id);
          yield* startTurn(stored, driver.respond, choice, null, begin).pipe(
            Effect.andThen(publishQueue(id)),
            Effect.onError(() => pauseQueue(id)),
          );
        });

      const declineForSteer = Effect.fnUntraced(function* (chatId: ChatId) {
        const queued = steeringIds.has(chatId) ? yield* store.queue(chatId) : [];
        const steer = queued.find(({ id }) => isSteering(chatId, id));
        if (!steer) return false;
        return yield* Effect.provideService(approvals.declineMainAgent(chatId), CurrentActor, steer.actor);
      });

      const startSteer = (chatId: ChatId, message: NewMessage) =>
        Effect.suspend(() => {
          steeringIds.set(chatId, new Set(steeringIds.get(chatId)).add(message.id));
          const inbox = inboxes.get(chatId);
          return inbox ? Effect.andThen(Queue.offer(inbox, message), declineForSteer(chatId)) : Effect.void;
        });

      const enqueue = Effect.fnUntraced(function* (
        id: ChatId,
        message: NewMessage,
        model: ModelChoice,
        steer: boolean,
      ) {
        const actor = yield* CurrentActor;
        const isFirst = (yield* store.queue(id)).every((each) => isSteering(id, each.id));
        const steers = steer && isSteerable(drafts.get(id));
        yield* audit.record({ actor, action: steers ? "SteerMessage" : "QueueMessage", target: id });
        yield* store.addQueued(id, { ...message, model, actor });
        if (steers) yield* startSteer(id, message);
        else if (isFirst) runningQueues.add(id);
        yield* Effect.ignoreCause(advanceQueue(id), { log: true });
      });

      const historyOf = Effect.fnUntraced(function* (id: ChatId) {
        const messages = yield* store.messages(id);
        const reply = unsaved.get(id);
        return {
          messages,
          unsavedReply: reply && !messages.some((each) => each.id === reply.id) ? reply : null,
        };
      });

      const chatState = Effect.fnUntraced(function* ({ chat, context }: StoredChat) {
        const { id } = chat;
        return {
          chat,
          context,
          draft: drafts.get(id) ?? null,
          queue: yield* queueOf(id),
          approvals: approvals.pending(id),
          processes: processes.overview(id),
          suggestion: suggestions.latest(id),
        };
      });

      const detailOf = Effect.fnUntraced(function* (stored: StoredChat) {
        const { messages, unsavedReply } = yield* historyOf(stored.chat.id);
        return {
          ...(yield* chatState(stored)),
          historyRevision: unsavedReply ? null : stored.historyRevision,
          messages: unsavedReply ? [...messages, withUnsavedNotice(unsavedReply)] : messages,
        };
      });

      const get = (id: ChatId) => Effect.flatMap(find(id), detailOf);

      const publishSnapshot = (id: ChatId) =>
        withTitleHeld(
          id,
          Effect.flatMap(get(id), (detail) => publish(id, { _tag: "Snapshot", detail })),
        ).pipe(Effect.ignoreCause({ log: true }));

      const findCopy = (chat: Chat) => {
        const id = copyIdOf(chat);
        return id === null ? Effect.succeedNone : worktrees.find(id);
      };

      const endTurn = Effect.fnUntraced(function* ({ id, provider }: Chat, ending: Ending) {
        if (!(yield* FiberMap.has(turns, id))) return false;
        yield* FiberMap.remove(turns, id);
        yield* finish(id, provider, ending);
        return true;
      });

      const stopTurn = (chat: Chat) =>
        Effect.andThen(pauseQueue(chat.id), endTurn(chat, { _tag: "Stopped" }));

      const interruptTurn = (id: ChatId) =>
        exclusively(
          id,
          Effect.gen(function* () {
            const { chat } = yield* find(id);
            yield* endTurn(chat, { _tag: "Interrupted" });
            const { session } = yield* find(id);
            const driver = drivers.get(chat.provider);
            if (driver && Option.isSome(session)) yield* driver.release(session.value);
          }),
        ).pipe(Effect.ignoreCause({ log: true }));

      const currentActivity = Effect.sync((): Activity => ({
        replies: drafts.size,
        waiting: [...drafts.keys()].filter((id) => approvals.pending(id).length > 0).length,
        tasks: processes.countRunning("task"),
        servers: processes.countRunning("server"),
      }));

      const listChanges = Stream.unwrap(
        Effect.map(PubSub.subscribe(listed), (subscription) =>
          Stream.concat(Stream.make(undefined), Stream.fromSubscription(subscription)),
        ),
      );

      const saveHeldWork = Effect.gen(function* () {
        const isIdle = (id: ChatId) => !drafts.has(id);
        yield* heldWork.save({
          savedAt: yield* Clock.currentTimeMillis,
          queues: [...runningQueues].filter(isIdle),
          replies: [...heldReplies]
            .filter(([id]) => isIdle(id))
            .map(([chatId, causes]) => ({ chatId, causes })),
        });
      });

      const releaseWork = Effect.suspend(() => {
        holding = false;
        const replies = new Map(heldReplies);
        heldReplies.clear();
        return Effect.forEach(
          new Set([...runningQueues, ...replies.keys()]),
          (id) => advance(id, replies.get(id) ?? []),
          { discard: true },
        );
      });

      const resumeHeldWork = Effect.gen(function* () {
        const saved = Option.getOrNull(yield* heldWork.load);
        if (!saved) return;
        yield* heldWork.save(null);
        if ((yield* Clock.currentTimeMillis) - saved.savedAt > HELD_WORK_EXPIRY_MS) return;
        for (const id of saved.queues) runningQueues.add(id);
        for (const { chatId, causes } of saved.replies) heldReplies.set(chatId, causes);
        yield* releaseWork;
      });

      const cutSession = (
        { chat: { provider }, session }: StoredChat,
        turns: AgentTurnIds,
      ): Effect.Effect<CutSession, AgentCutFailed> => {
        if (Option.isNone(session) || turns.kept.length === 0)
          return Effect.succeed({ session: Option.none(), renamedTurns: new Map() });
        const driver = drivers.get(provider);
        if (driver) return driver.cut(session.value, turns);
        const { message: reason } = new ModelUnavailable({ provider });
        return new AgentCutFailed({ message: reason, outcome: "NotReached" });
      };

      const finishRewind = (stored: StoredChat, pending: PendingRewind, resumed: boolean) => {
        const { id } = stored.chat;
        const { messageId, replacement } = pending;
        const cancel = Effect.andThen(
          store.setPendingRewind(id, null),
          removeFilesOf(id, replacement ? [replacement] : []),
        );
        return Effect.gen(function* () {
          yield* FiberMap.remove(retries, id);
          const { messages, unsavedReply } = yield* historyOf(id);
          const history = unsavedReply ? [...messages, unsavedReply] : messages;
          const found = planRewind(history, yield* store.turns(id), messageId);
          if (Option.isNone(found)) return yield* cancel;
          const { since, removed, keptUpdates, turns: turnIds } = found.value;
          const cut = yield* cutSession(stored, turnIds).pipe(
            Effect.catchTag(
              "AgentCutFailed",
              Effect.fnUntraced(function* ({ message: reason, outcome }) {
                const unfinished = outcome === "Unknown" || (outcome === "NotReached" && resumed);
                if (!unfinished) yield* cancel;
                return yield* new RewindFailed({ reason, unfinished });
              }),
            ),
          );
          const queued = yield* store.queue(id);
          yield* store.rewind(id, {
            ...cut,
            ...pending,
            removedIds: removed.map((each) => each.id),
            since,
            keptUpdates:
              keptUpdates.length === 0 ? null : yield* message(yield* ids.next, "assistant", keptUpdates),
          });
          rewoundPeriods.add(id, { since, until: yield* Clock.currentTimeMillis });
          unsaved.delete(id);
          heldReplies.delete(id);
          automaticReplies.reset(id);
          yield* approvals.forget(id);
          yield* cleanups.start;
          yield* publishSnapshot(id);
          yield* listChanged;
          yield* processes.forgetSince(id, since);
          yield* removeFilesOf(id, [...removed, ...queued]);
        }).pipe(
          Effect.onError(() => retryUnsaved(id)),
          Effect.uninterruptible,
        );
      };

      const findReady = Effect.fnUntraced(function* (id: ChatId) {
        const stored = yield* find(id);
        if (stored.pendingRewind === null) return stored;
        yield* finishRewind(stored, stored.pendingRewind, true);
        return yield* find(id);
      });

      const rewindTo = Effect.fnUntraced(function* <E>(
        id: ChatId,
        messageId: string,
        composeReplacement: (chat: Chat) => Effect.Effect<StoredQueuedMessage | null, E>,
      ) {
        const found = yield* find(id);
        const unfinished = found.pendingRewind?.messageId === messageId ? found.pendingRewind : null;
        const { chat } = unfinished ? found : yield* findReady(id);
        if (!(yield* store.turns(id)).some((turn) => turn.messageId === messageId)) return;
        const replacement = yield* composeReplacement(chat);
        yield* audit.record({
          actor: yield* CurrentActor,
          action: replacement ? "EditMessage" : "RewindChat",
          target: JSON.stringify({ chatId: id, messageId }),
        });
        yield* stopTurn(chat);
        const pending = { messageId, replacement };
        yield* store.setPendingRewind(id, pending);
        if (unfinished?.replacement) yield* removeFilesOf(id, [unfinished.replacement]);
        if (replacement) runningQueues.add(id);
        yield* finishRewind(yield* find(id), pending, unfinished !== null).pipe(
          Effect.onError(() => pauseQueue(id)),
        );
        if (replacement) yield* Effect.ignoreCause(sendQueuedNow(id, replacement), { log: true });
      }, Effect.uninterruptible);

      const limitReply = (id: ChatId) =>
        exclusively(
          id,
          Effect.gen(function* () {
            const { chat } = yield* find(id);
            if (!drivers.get(chat.provider)?.canLimitReplies) yield* stopTurn(chat);
          }),
        ).pipe(Effect.catchTag("ChatNotFound", () => Effect.void));

      const removeWith = <E>(
        chatIds: ReadonlyArray<ChatId>,
        discard: ReadonlyArray<ChatId>,
        remove: Effect.Effect<void, E, CurrentActor>,
      ): Effect.Effect<RemovedChats, E, CurrentActor> =>
        chatIds.reduceRight(
          (locked, id) => exclusively(id, locked),
          Effect.gen(function* () {
            const stored = Effect.map(Effect.forEach(chatIds, store.find), Arr.getSomes);
            yield* Effect.forEach(
              yield* stored,
              ({ chat }) => Effect.andThen(stopTurn(chat), stopNaming(chat.id)),
              { concurrency: DELETE_CONCURRENCY },
            );
            const found = yield* stored;
            const copies = yield* Effect.forEach(found, (each) =>
              Effect.map(
                findCopy(each.chat),
                Option.map((copy) => ({ ...each, copy })),
              ),
            );
            yield* Effect.forEach(chatIds, (id) => FiberMap.remove(retries, id));
            yield* remove.pipe(Effect.onError(() => Effect.forEach(chatIds, retryUnsaved)));
            yield* cleanups.start;
            yield* Effect.forEach(
              found,
              Effect.fnUntraced(function* ({ chat: { id } }) {
                dropDraft(id);
                unsaved.delete(id);
                heldReplies.delete(id);
                rewoundPeriods.reset(id);
                automaticReplies.reset(id);
                yield* approvals.forget(id);
                yield* suggestions.forget(id);
                yield* audit
                  .record({ actor: yield* CurrentActor, action: "DeleteChat", target: id })
                  .pipe(Effect.ignoreCause({ log: true }));
              }),
            );
            yield* listChanged;
            yield* Effect.forEach(chatIds, processes.forget, { concurrency: "unbounded", discard: true });
            const kept = yield* Effect.forEach(
              Arr.getSomes(copies),
              ({ chat, session, copy }) => {
                const driver = drivers.get(chat.provider);
                const stopAgent =
                  driver && Option.isSome(session) ? driver.release(session.value) : Effect.void;
                return worktrees.remove(copy, discard.includes(chat.id), stopAgent);
              },
              { concurrency: DELETE_CONCURRENCY },
            );
            return { deleted: found.map(({ chat }) => chat.id), kept: Arr.getSomes(kept) };
          }),
        );

      for (const { chatId, reply } of yield* store.unfinished) {
        const ended = endReply(reply, { _tag: "Interrupted" });
        yield* store.append(chatId, ended, progressAfter(ended)).pipe(Effect.ignoreCause({ log: true }));
      }

      yield* Effect.forEach(
        processes.interrupted,
        (ended) => Effect.ignoreCause(reportEnding(ended), { log: true }),
        { discard: true },
      );

      yield* approvals.changes.pipe(
        Stream.runForEach(
          Effect.fnUntraced(function* (id) {
            yield* updateTurnClock(id);
            if (yield* declineForSteer(id)) return;
            yield* publish(id, { _tag: "ApprovalsChanged", approvals: approvals.pending(id) });
            yield* listChanged;
          }),
        ),
        keepRunning("Following approvals"),
        Effect.forkScoped,
      );

      yield* processes.changes.pipe(
        Stream.runForEach((id) =>
          publish(id, { _tag: "ProcessesChanged", processes: processes.overview(id) }),
        ),
        keepRunning("Following processes"),
        Effect.forkScoped,
      );

      yield* suggestions.changes.pipe(
        Stream.runForEach((id) =>
          publish(id, { _tag: "SuggestionChanged", suggestion: suggestions.latest(id) }),
        ),
        keepRunning("Following message suggestions"),
        Effect.forkScoped,
      );

      yield* processes.endings.pipe(
        Stream.runForEach((ended) =>
          FiberSet.run(advances, Effect.ignoreCause(reportEnding(ended), { log: true })),
        ),
        keepRunning("Reporting ended processes"),
        Effect.forkScoped,
      );

      yield* generations.endings.pipe(
        Stream.runForEach((ended) =>
          FiberSet.run(advances, Effect.ignoreCause(reportGeneration(ended), { log: true })),
        ),
        keepRunning("Reporting ended generations"),
        Effect.forkScoped,
      );

      yield* copyHeads.changes.pipe(
        Stream.runForEach(() => listChanged),
        keepRunning("Following copy heads"),
        Effect.forkScoped,
      );

      yield* Effect.ignoreCause(resumeHeldWork, { log: true });

      for (const id of yield* store.pendingRewinds) {
        yield* FiberSet.run(advances, Effect.ignoreCause(exclusively(id, findReady(id)), { log: true }));
      }

      const currentState = ({ id, status, unread }: ChatSummary): Pick<ChatSummary, "status" | "unread"> => {
        if (!drafts.has(id)) return { status, unread };
        return { status: replyStatusOf(approvals.pending(id)), unread: false };
      };

      const currentHead = (chat: ChatSummary) => {
        const copy = copyIdOf(chat);
        return (copy === null ? undefined : copyHeads.get(copy)) ?? chat.head;
      };

      return Chats.of({
        list: Effect.map(store.list, (chats) =>
          chats.map((chat) => ({ ...chat, ...currentState(chat), head: currentHead(chat) })),
        ),
        get,
        start: Effect.fn("Chats.start")(function* (projectId, prompt, model, base) {
          const driver = yield* driverFor(model);
          return yield* exclusivelyInProject(
            projectId,
            Effect.gen(function* () {
              yield* projects.get(projectId);
              const stored = yield* store.create({
                projectId,
                base,
                model,
                title: firstMessageTitle(prompt),
              });
              const { id } = stored.chat;
              const composed = compose(id, prompt).pipe(
                Effect.onError(() =>
                  store.remove(id).pipe(Effect.andThen(cleanups.start), Effect.andThen(listChanged)),
                ),
              );
              return yield* exclusively(
                id,
                Effect.flatMap(composed, (first) =>
                  Effect.andThen(
                    startNaming(stored, prompt.text, model),
                    deliver(stored, driver, first, model),
                  ),
                ),
              );
            }),
          );
        }),
        send: Effect.fn("Chats.send")((id, prompt, model, steer) =>
          exclusively(
            id,
            Effect.gen(function* () {
              const { chat } = yield* findFor(id, model);
              const composed = yield* compose(id, prompt);
              if (!drafts.has(id) && !runningQueues.has(id) && !steeringIds.has(id))
                return yield* sendNow(id, composed, model);
              yield* enqueue(id, composed, model, steer);
              return chat;
            }),
          ),
        ),
        sendQueued: Effect.fn("Chats.sendQueued")((id, messageId) =>
          exclusively(
            id,
            Effect.gen(function* () {
              yield* findReady(id);
              const queued = (yield* store.queue(id)).find((message) => message.id === messageId);
              if (!queued || isSteering(id, messageId) || !isSteerable(drafts.get(id))) return;
              if (drafts.has(id)) {
                yield* audit.record({ actor: yield* CurrentActor, action: "SteerMessage", target: id });
                yield* startSteer(id, queued);
                yield* Effect.ignoreCause(advanceQueue(id), { log: true });
              } else {
                yield* sendQueuedNow(id, queued);
              }
            }),
          ),
        ),
        removeQueued: Effect.fn("Chats.removeQueued")((id, messageId) =>
          exclusively(
            id,
            Effect.gen(function* () {
              if (isSteering(id, messageId)) return false;
              const queued = (yield* store.queue(id)).find((message) => message.id === messageId);
              if (!queued || !(yield* store.removeQueued(id, messageId))) return false;
              yield* audit
                .record({ actor: yield* CurrentActor, action: "RemoveQueuedMessage", target: id })
                .pipe(Effect.andThen(publishQueue(id)), Effect.ignoreCause({ log: true }));
              yield* removeFilesOf(id, [queued]);
              return true;
            }).pipe(Effect.uninterruptible),
          ),
        ),
        resumeQueue: Effect.fn("Chats.resumeQueue")((id) =>
          exclusively(
            id,
            Effect.gen(function* () {
              yield* findReady(id);
              yield* audit.record({ actor: yield* CurrentActor, action: "ResumeQueue", target: id });
              runningQueues.add(id);
              yield* Effect.onError(advanceQueue(id), () => pauseQueue(id));
            }),
          ),
        ),
        edit: Effect.fn("Chats.edit")(function* (id, messageId, prompt, model) {
          const actor = yield* CurrentActor;
          const composeReplacement = (chat: Chat) =>
            Effect.andThen(requireProvider(chat, model), compose(id, prompt)).pipe(
              Effect.map((composed) => ({ ...composed, model, actor })),
            );
          yield* exclusively(id, rewindTo(id, messageId, composeReplacement));
        }),
        rewind: Effect.fn("Chats.rewind")((id, messageId) =>
          exclusively(
            id,
            rewindTo(id, messageId, () => Effect.succeed(null)),
          ),
        ),
        retrySetup: Effect.fn("Chats.retrySetup")((id) =>
          whileIdle(
            id,
            Effect.fnUntraced(function* (stored) {
              if (stored.pendingBase === null || (yield* store.turns(id)).length === 0) return;
              const choice = yield* savedChoice(stored.chat);
              yield* startTurn(
                stored,
                (yield* driverFor(choice)).respond,
                choice,
                null,
                Effect.fnUntraced(function* () {
                  const messages = yield* store.messages(id);
                  const last = messages.at(-1);
                  if (last?.role === "assistant") yield* store.removeMessage(id, last.id);
                  yield* audit.record({ actor: yield* CurrentActor, action: "RetrySetup", target: id });
                  yield* publishSnapshot(id);
                  return promptsForNewSession(messages);
                }),
              );
            }),
          ),
        ),
        continueReply: Effect.fn("Chats.continueReply")((id) =>
          whileIdle(
            id,
            Effect.fnUntraced(function* (stored) {
              const messages = yield* store.messages(id);
              if (!findInterrupted(messages)) return;
              yield* continueWith(
                stored,
                Effect.fnUntraced(function* (draft) {
                  yield* audit.record({ actor: yield* CurrentActor, action: "ContinueReply", target: id });
                  yield* publish(id, { _tag: "DraftStarted", messages: [], draft });
                  const prompts = Option.isSome(stored.session)
                    ? [...undeliveredUpdates(messages), ...unansweredPrompts(messages)]
                    : promptsForNewSession(messages);
                  return [...prompts, textPrompt(INTERRUPTED)];
                }),
              );
            }),
          ),
        ),
        continueFresh: Effect.fn("Chats.continueFresh")((id) =>
          whileIdle(
            id,
            Effect.fnUntraced(function* (stored) {
              const messages = yield* store.messages(id);
              if (!findContextFull(messages)) return;
              yield* continueWith(
                { ...stored, session: Option.none(), context: null },
                Effect.fnUntraced(function* (draft) {
                  yield* audit.record({ actor: yield* CurrentActor, action: "ContinueFresh", target: id });
                  yield* startDraft(id, draft, { _tag: "FreshContext", status: "running" });
                  return [textPrompt(handoffOf(messages)), textPrompt(CONTINUE)];
                }),
              );
            }),
          ),
        ),
        compact: Effect.fn("Chats.compact")((id) =>
          whileIdle(
            id,
            Effect.fnUntraced(function* (stored) {
              const choice = yield* savedChoice(stored.chat);
              const { compact } = yield* driverFor(choice);
              if (!compact || Option.isNone(stored.session) || stored.context === null) return;
              yield* startTurn(
                stored,
                compact,
                choice,
                null,
                Effect.fnUntraced(function* (draft) {
                  yield* audit.record({ actor: yield* CurrentActor, action: "CompactChat", target: id });
                  yield* startDraft(id, draft, { _tag: "Compaction", status: "running", requested: true });
                  return [];
                }),
              );
            }),
          ),
        ),
        access: approvals.access,
        setAccess: Effect.fn("Chats.setAccess")(function* (access) {
          const previous = yield* approvals.setAccess(access);
          const limits = previous !== access && (previous === "full" || access === "read");
          const limited = yield* Effect.forEach(
            limits ? [...drafts.keys()] : [],
            (id) => Effect.exit(limitReply(id)),
            { concurrency: "unbounded" },
          );
          yield* audit.record({ actor: yield* CurrentActor, action: "SetAgentAccess", target: access });
          yield* Exit.asVoidAll(limited);
        }, Effect.uninterruptible),
        answerApproval: approvals.answer,
        provideSecrets: approvals.provideSecrets,
        answerQuestions: approvals.answerQuestions,
        stopProcess: processes.stop,
        dismissProcess: processes.dismiss,
        processOutput: (id, processId) =>
          Effect.sync(() => {
            const found = processes.find(id, processId);
            if (!found) return null;
            const { command, directory, isLive, output } = found;
            return { command, directory, text: output().text, live: isLive };
          }),
        hasRunningProcesses: (ids) => Effect.sync(() => ids.some(processes.hasRunning)),
        rename: Effect.fn("Chats.rename")((id, title) =>
          withTitleHeld(
            id,
            Effect.gen(function* () {
              const { chat } = yield* find(id);
              yield* store.rename(id, title);
              yield* titleChanged(id, title);
              yield* audit.record({ actor: yield* CurrentActor, action: "RenameChat", target: id });
              return { ...chat, title };
            }),
          ),
        ),
        stop: Effect.fn("Chats.stop")(function* (id) {
          const { chat } = yield* find(id);
          if (!(yield* exclusively(id, stopTurn(chat)))) return;
          yield* audit.record({ actor: yield* CurrentActor, action: "StopReply", target: id });
        }),
        findUnsaved: Effect.fn("Chats.findUnsaved")((ids) =>
          Effect.filter(
            ids,
            Effect.fnUntraced(function* (id) {
              const found = yield* store.find(id);
              if (Option.isNone(found)) return false;
              const copy = yield* findCopy(found.value.chat);
              return Option.isSome(copy) && (yield* worktrees.hasUnsavedWork(copy.value));
            }),
            { concurrency: DELETE_CONCURRENCY },
          ),
        ),
        remove: Effect.fn("Chats.remove")((ids, discard) =>
          Effect.forEach(
            ids,
            (id) =>
              removeWith([id], discard, store.remove(id)).pipe(
                Effect.map(({ kept }): RemovedChats => ({ deleted: [id], kept })),
                Effect.catchDefect((defect) =>
                  Effect.as(Effect.logError("A chat could not be deleted", defect), {
                    deleted: [],
                    kept: [],
                  }),
                ),
              ),
            { concurrency: DELETE_CONCURRENCY },
          ).pipe(
            Effect.map((removed) => ({
              deleted: removed.flatMap(({ deleted }) => deleted),
              kept: removed.flatMap(({ kept }) => kept),
            })),
            Effect.uninterruptible,
          ),
        ),
        removeProject: Effect.fn("Chats.removeProject")((id, discard) =>
          exclusivelyInProject(
            id,
            Effect.flatMap(store.list, (all) => {
              const owned = all.filter(({ projectId }) => projectId === id);
              return removeWith(
                owned.map((chat) => chat.id),
                discard,
                projects.remove(id),
              );
            }),
          ).pipe(Effect.uninterruptible),
        ),
        edits: store.edits,
        markRead: (ids) => Effect.andThen(store.markRead(ids), listChanged),
        listChanges,
        watch: (id, historyRevision) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const subscription = yield* PubSub.subscribe(events);
              const stored = yield* find(id);
              const initial: ChatEvent =
                historyRevision === stored.historyRevision && !unsaved.has(id)
                  ? { _tag: "HistoryUnchanged", state: yield* chatState(stored) }
                  : { _tag: "Snapshot", detail: yield* detailOf(stored) };
              return Stream.concat(
                Stream.make(initial),
                Stream.fromSubscription(subscription).pipe(
                  Stream.filter((published) => published.chatId === id),
                  Stream.map((published) => published.event),
                ),
              );
            }),
          ),
        reportMerge: Effect.fn("Chats.reportMerge")((id, merge) =>
          exclusively(
            id,
            Effect.gen(function* () {
              const stored = yield* store.find(id);
              if (Option.isNone(stored) || stored.value.pendingRewind !== null) return false;
              if (drafts.has(id) || unsaved.has(id)) return false;
              const reported = (yield* store.messages(id)).some(({ parts }) =>
                parts.some((part) => part._tag === "PullRequestMerged" && part.number === merge.number),
              );
              if (!reported) yield* addUpdate(id, yield* ids.next, merge, null);
              return true;
            }),
          ),
        ),
        settledTurns: Stream.fromPubSub(settled),
        activity: Stream.merge(listChanges, processes.changes).pipe(
          Stream.mapEffect(() => currentActivity),
          Stream.changes,
        ),
        holdWork: Effect.suspend(() => {
          holding = true;
          return currentActivity;
        }),
        releaseWork,
        shutDown: Effect.fn("Chats.shutDown")(function* (resume) {
          holding = true;
          const replying = [...drafts.keys()];
          if (resume) yield* Effect.ignoreCause(saveHeldWork, { log: true });
          yield* Effect.all(
            [Effect.forEach(replying, interruptTurn, { concurrency: "unbounded" }), processes.shutDown],
            { concurrency: "unbounded", discard: true },
          );
          yield* Effect.forEach(
            [...unsaved.keys()],
            (id) => Effect.ignoreCause(saveUnsaved(id), { log: true }),
            { discard: true },
          );
        }),
      });
    }),
  );
}
