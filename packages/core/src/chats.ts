import {
  type AgentAccess,
  type AgentAction,
  type AgentProviderId,
  applyDraftChanges,
  type ChatMessage,
  type Draft,
  type DraftChange,
  type EditedFile,
  type EntryRef,
  filesIn,
  type Hunk,
  imageLabel,
  imagesIn,
  isCreatingPage,
  type MessagePart,
  type ApprovalAnswer,
  type ImageState,
  type Chat,
  ChatBusy,
  type ChatDetail,
  type ChatEvent,
  type ChatId,
  ChatNotFound,
  type ChatPrompt,
  type ChatPromptError,
  type ChatQueue,
  type ChatStatus,
  type ChatSummary,
  copyIdOf,
  type ModelChoice,
  ModelUnavailable,
  type ProcessEnded,
  type ProcessOutput,
  type ProjectId,
  type ProjectNotFound,
  type RemovedChats,
  replaceImageReferences,
  RewindFailed,
  type SecretValues,
  type SettledChatStatus,
  type StepTitle,
  type StoredImage,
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
} from "effect";
import {
  type AgentContent,
  AgentCutFailed,
  type AgentProviderDriver,
  AgentProviderDrivers,
  type AgentToolkit,
  type AgentTurnEvent,
  type AgentTurnIds,
  AuditLog,
  ChatStore,
  CurrentActor,
  type CutSession,
  type FileEdit,
  IdGenerator,
  type NewMessage,
  type PendingRewind,
  type ReadyChat,
  type StoredChat,
  type StoredQueuedMessage,
} from "./ports.ts";
import { Approvals } from "./agent-access/approvals.ts";
import { actionTitle, setupTitle, webLookupTitle } from "./agent-access/action-title.ts";
import { AgentWorkspaces } from "./agent-access/workspaces.ts";
import { AgentTools } from "./agent-tools/agent-tools.ts";
import { ChatFiles } from "./chat-files.ts";
import { ChatImages } from "./chat-images.ts";
import { ChatPages } from "./chat-pages.ts";
import { ChatTitles, firstMessageTitle } from "./chat-titles.ts";
import { Cleanups } from "./cleanups.ts";
import { CopyHeads } from "./copy-heads.ts";
import { keepRunning } from "./keep-running.ts";
import { makeKeyedLimit } from "./keyed-limit.ts";
import { planRewind } from "./plan-rewind.ts";
import { makeAutomaticReplies, processUpdateText, undeliveredUpdates } from "./process-updates.ts";
import { type EndedProcess, Processes } from "./processes.ts";
import { Projects } from "./projects.ts";
import { makeRewoundPeriods } from "./rewound-periods.ts";
import { type TrackStep, Worktrees } from "./worktrees.ts";

const BATCH_SIZE = 256;
const BATCH_WINDOW = "33 millis";
const SAVE_INTERVAL = "1 second";
const DELETE_CONCURRENCY = 8;
const READ_CONCURRENCY = 4;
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

type Ending = Extract<MessagePart, { readonly _tag: "Stopped" | "Failed" }>;

const endPart = (part: MessagePart): MessagePart => {
  if (part._tag === "Tool" && part.status === "running") return { ...part, status: "failed" };
  if (part._tag === "Image" && part.state._tag === "Generating") {
    return { ...part, state: { _tag: "Failed", message: IMAGE_UNFINISHED } };
  }
  if (isCreatingPage(part)) return { ...part, state: { _tag: "Failed", message: PAGE_UNFINISHED } };
  return part;
};

const endParts = (parts: ReadonlyArray<MessagePart>, ending: Ending | null): ReadonlyArray<MessagePart> => [
  ...parts.map(endPart),
  ...(ending ? [ending] : []),
];

const statusAfter = ({ parts }: ChatMessage): SettledChatStatus => {
  switch (parts.at(-1)?._tag) {
    case "Failed":
      return "failed";
    case "Stopped":
      return "idle";
    default:
      return "unread";
  }
};

const withUnsavedNotice = (reply: ChatMessage): ChatMessage => ({
  ...reply,
  parts: [...reply.parts, { _tag: "Failed", message: UNSAVED }],
});

const changeOf = (
  event: Exclude<AgentTurnEvent, { readonly _tag: "SessionOpened" | "ImageGenerated" | "MessageReceived" }>,
  toolkit: AgentToolkit,
  titleOf: (action: AgentAction) => Effect.Effect<StepTitle>,
  keepEdits: (edits: ReadonlyArray<FileEdit>) => Effect.Effect<ReadonlyArray<EditedFile>>,
): Effect.Effect<DraftChange | null> => {
  switch (event._tag) {
    case "ActionStarted":
      return Effect.map(titleOf(event.action), (title) => ({
        _tag: "ToolStarted",
        id: event.id,
        title,
        action: event.action._tag,
      }));
    case "ToolStarted":
      return Effect.map(toolkit.step(event.name, event.input), (step) => {
        if (!step) return null;
        const { id } = event;
        return step._tag === "Page"
          ? { _tag: "PageStarted", id, title: step.title }
          : { _tag: "ToolStarted", id, title: step.title, action: step.action };
      });
    case "WebLookupStarted":
      return Effect.succeed({
        _tag: "ToolStarted",
        id: event.id,
        title: webLookupTitle(event.lookup),
        action: "Web",
      });
    case "WebLookupFinished":
      return Effect.succeed({
        _tag: "ToolFinished",
        id: event.id,
        failed: false,
        title: webLookupTitle(event.lookup),
      });
    case "ToolFinished": {
      const { edits, ...finished } = event;
      return edits.length === 0
        ? Effect.succeed(finished)
        : Effect.map(keepEdits(edits), (kept) => ({ ...finished, edits: kept }));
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

const fromUser = (messages: ReadonlyArray<ChatMessage>) => messages.filter(({ role }) => role === "user");

const countMarked = (hunks: ReadonlyArray<Hunk>, mark: "+" | "-") =>
  Arr.reduce(hunks, 0, (total, hunk) => total + Arr.countBy(hunk, (line) => line.startsWith(mark)));

type PreparedChat = StoredChat & { readonly chat: ReadyChat };

type SendError = ChatNotFound | ModelUnavailable | RewindFailed;

interface Published {
  readonly chatId: ChatId;
  readonly event: ChatEvent;
}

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
      secrets: SecretValues,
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
    ) => Effect.Effect<Chat, SendError | ChatPromptError, CurrentActor>;
    readonly sendQueued: (id: ChatId, messageId: string) => Effect.Effect<void, SendError, CurrentActor>;
    readonly removeQueued: (id: ChatId, messageId: string) => Effect.Effect<boolean, never, CurrentActor>;
    readonly resumeQueue: (id: ChatId) => Effect.Effect<void, SendError, CurrentActor>;
    readonly edit: (
      id: ChatId,
      messageId: string,
      prompt: ChatPrompt,
      model: ModelChoice,
    ) => Effect.Effect<boolean, SendError | ChatPromptError, CurrentActor>;
    readonly rewind: (
      id: ChatId,
      messageId: string,
    ) => Effect.Effect<boolean, ChatNotFound | RewindFailed, CurrentActor>;
    readonly retrySetup: (id: ChatId) => Effect.Effect<void, SendError | ChatBusy, CurrentActor>;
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
    readonly markRead: (id: ChatId) => Effect.Effect<void>;
    readonly listChanges: Stream.Stream<void>;
    readonly watch: (id: ChatId) => Stream.Stream<ChatEvent, ChatNotFound>;
    readonly settledTurns: Stream.Stream<AgentProviderId>;
  }
>()("@starlight/core/Chats") {
  static readonly layer = Layer.effect(Chats)(
    Effect.gen(function* () {
      const store = yield* ChatStore;
      const projects = yield* Projects;
      const agentTools = yield* AgentTools;
      const approvals = yield* Approvals;
      const processes = yield* Processes;
      const workspaces = yield* AgentWorkspaces;
      const files = yield* ChatFiles;
      const images = yield* ChatImages;
      const pages = yield* ChatPages;
      const cleanups = yield* Cleanups;
      const worktrees = yield* Worktrees;
      const copyHeads = yield* CopyHeads;
      const titles = yield* ChatTitles;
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
      const processUpdates = new Map<ChatId, Map<string, ProcessEnded>>();
      const automaticReplies = makeAutomaticReplies();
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
          createdAt,
          startsTurn: false,
        }));

      const failureOf = (cause: Cause.Cause<unknown>) => {
        const error = Cause.squash(cause);
        return error instanceof Error ? error.message : String(error);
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
          yield* store.append(chatId, reply, statusAfter(reply));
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

      const addProcessUpdate = Effect.fnUntraced(function* (
        chatId: ChatId,
        id: string,
        update: ProcessEnded,
      ) {
        const added = yield* message(id, "assistant", [update]);
        const { _tag } = update.ending;
        yield* store.append(chatId, added, _tag === "Finished" || _tag === "Failed" ? "unread" : null);
        yield* publish(chatId, { _tag: "MessageChanged", message: added });
        yield* listChanged;
      });

      const finish = (chatId: ChatId, provider: AgentProviderId, ending: Ending | null) =>
        Effect.gen(function* () {
          const draft = drafts.get(chatId);
          if (!draft) return [];
          const reply = yield* message(draft.id, "assistant", endParts(draft.parts, ending));
          const saved = yield* Effect.exit(store.append(chatId, reply, statusAfter(reply)));
          const updates = processUpdates.get(chatId) ?? new Map<string, ProcessEnded>();
          drafts.delete(chatId);
          inboxes.delete(chatId);
          processUpdates.delete(chatId);
          if (Exit.isSuccess(saved)) {
            yield* publish(chatId, { _tag: "MessageChanged", message: reply });
          } else {
            unsaved.set(chatId, reply);
            yield* Effect.logError("A reply could not be saved", saved.cause);
            yield* publish(chatId, { _tag: "MessageChanged", message: withUnsavedNotice(reply) });
            yield* retryUnsaved(chatId);
          }
          yield* Effect.forEach(updates, ([id, update]) =>
            Effect.ignoreCause(addProcessUpdate(chatId, id, update), { log: true }),
          );
          yield* listChanged;
          yield* PubSub.publish(settled, provider);
          return [...updates.values()];
        }).pipe(Effect.uninterruptible);

      const saveWhileUnfinished = (id: ChatId) => {
        let saved: Draft | undefined;
        const save = Effect.gen(function* () {
          const draft = drafts.get(id);
          if (!draft || draft === saved) return;
          yield* store.saveUnfinished(id, yield* message(draft.id, "assistant", draft.parts));
          saved = draft;
        }).pipe(Effect.ignoreCause({ log: true }));
        return save.pipe(Effect.repeat(Schedule.spaced(SAVE_INTERVAL)), Effect.ensuring(save));
      };

      const changeDraft = (chatId: ChatId, changes: ReadonlyArray<DraftChange>) =>
        Effect.suspend(() => {
          const current = drafts.get(chatId);
          if (!current || changes.length === 0) return Effect.void;
          const draft = applyDraftChanges(current, changes);
          drafts.set(chatId, draft);
          return publish(chatId, { _tag: "DraftChanged", id: draft.id, revision: draft.revision, changes });
        });

      const receive = Effect.fnUntraced(function* (chatId: ChatId, messageId: string) {
        const update = processUpdates.get(chatId)?.get(messageId);
        if (update) {
          processUpdates.get(chatId)?.delete(messageId);
          return yield* changeDraft(chatId, [update]);
        }
        const received = (yield* store.queue(chatId)).find(({ id }) => id === messageId);
        const draft = drafts.get(chatId);
        if (!received || !draft) return;
        const unfinishedPages = draft.parts.filter(isCreatingPage);
        const ended = draft.parts.filter((part) => !isCreatingPage(part));
        const reply = yield* message(draft.id, "assistant", endParts(ended, null));
        const prompt = yield* message(messageId, "user", received.parts);
        const splits = reply.parts.length > 0;
        const messages = splits ? [reply, prompt] : [prompt];
        yield* Effect.forEach(messages, (each) => store.append(chatId, each, "idle"));
        dropSteer(chatId, messageId);
        automaticReplies.reset(chatId);
        const next: Draft = {
          ...(splits ? { id: yield* ids.next, revision: 0, parts: unfinishedPages } : draft),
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
          Effect.flatMap(ids.next, (id) =>
            changeDraft(chatId, [
              { _tag: "ToolStarted", id, title: setupTitle(step, base), action: "Setup" },
            ]).pipe(
              Effect.andThen(work),
              Effect.onExit((exit) =>
                changeDraft(chatId, [{ _tag: "ToolFinished", id, failed: Exit.isFailure(exit) }]),
              ),
            ),
          );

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
          base,
          name: unnamedCopy ? null : title,
          track: trackSetup(id, base),
          attach: Effect.fnUntraced(function* (copy) {
            yield* store.attachCopy(id, copy);
            unnamedCopies.delete(id);
            if (unnamedCopy) yield* Deferred.succeed(unnamedCopy, copy);
            yield* publishSnapshot(id);
            yield* listChanged;
          }),
        });
        return { ...stored, chat: { ...chat, workingProjectId } };
      });

      const contentOf = (chatId: ChatId, messages: ReadonlyArray<NewMessage>) =>
        Effect.all(
          messages.flatMap(({ parts }) => [
            ...imagesIn(parts).flatMap(({ file }, index) => [
              textContent(`${imageLabel(index)}:`),
              images.readForAgent(chatId, file),
            ]),
            ...parts.flatMap((part) => {
              if (part._tag === "ProcessEnded") return [textContent(processUpdateText(part))];
              if (part._tag !== "Text") return [];
              return [textContent(replaceImageReferences(part.text, (_, label) => label))];
            }),
          ]),
          { concurrency: READ_CONCURRENCY },
        );

      const respond = (
        { chat, session }: PreparedChat,
        driver: AgentProviderDriver,
        turnId: string,
        messages: ReadonlyArray<ChatMessage>,
        model: ModelChoice,
        steers: Queue.Dequeue<NewMessage>,
      ) => {
        const { id, workingProjectId } = chat;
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
        const received = new Set<string>();
        return Effect.gen(function* () {
          const workspace = yield* workspaces.open(chat);
          const toolkit = yield* agentTools.forChat({
            id,
            provider: chat.provider,
            workingProjectId,
            directory: Option.map(workspace, ({ directory }) => directory),
            pages: yield* pages.forTurn(id, {
              pages: Effect.map(store.messages(id), (saved) =>
                [...saved.flatMap(({ parts }) => parts), ...(drafts.get(id)?.parts ?? [])].filter(
                  (part) => part._tag === "Page",
                ),
              ),
              onShow: (pageId, page) => changeDraft(id, [{ _tag: "PageShown", id: pageId, page }]),
            }),
          });
          const prompt = yield* contentOf(id, messages);
          const nextSteer = Effect.flatMap(Queue.take(steers), (message) =>
            Effect.map(contentOf(id, [message]), (content) => ({ id: message.id, content })),
          );
          yield* driver.respond({ turnId, prompt, session, model, toolkit, workspace, nextSteer }).pipe(
            Stream.tap((event) =>
              Effect.sync(() => {
                if (event._tag === "MessageReceived") received.add(event.id);
              }),
            ),
            Stream.groupedWithin(BATCH_SIZE, BATCH_WINDOW),
            Stream.runForEach((events) =>
              Effect.gen(function* () {
                const changes: Array<DraftChange> = [];
                for (const event of events) {
                  if (event._tag === "SessionOpened") {
                    yield* store.saveSession(id, event.session);
                  } else if (event._tag === "ImageGenerated") {
                    yield* changeDraft(id, changes.splice(0));
                    yield* keepImage(id, event.id, event.content);
                  } else if (event._tag === "MessageReceived") {
                    yield* changeDraft(id, changes.splice(0));
                    yield* receive(id, event.id);
                  } else {
                    const change = yield* changeOf(event, toolkit, titleOf, keepEdits);
                    if (change) appendChange(changes, change);
                  }
                }
                yield* changeDraft(id, changes);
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

      const takeTurn = (
        stored: StoredChat,
        driver: AgentProviderDriver,
        turnId: string,
        messages: ReadonlyArray<ChatMessage>,
        model: ModelChoice,
        steers: Queue.Dequeue<NewMessage>,
      ) => {
        const { id } = stored.chat;
        return prepare(stored).pipe(
          Effect.flatMap((prepared) => respond(prepared, driver, turnId, messages, model, steers)),
          Effect.raceFirst(saveWhileUnfinished(id)),
          Effect.andThen(finish(id, model.provider, null)),
          Effect.flatMap((updates) =>
            FiberSet.run(
              advances,
              exclusively(
                id,
                rewoundPeriods.unlessRewound(id, Effect.andThen(sendNext(id), replyTo(id, updates))),
              ).pipe(Effect.ignoreCause({ log: true })),
            ),
          ),
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.failCause(cause)
              : Effect.andThen(
                  pauseQueue(id),
                  finish(id, model.provider, { _tag: "Failed", message: failureOf(cause) }),
                ),
          ),
        );
      };

      const findFor = Effect.fnUntraced(function* (id: ChatId, { provider }: ModelChoice) {
        const stored = yield* findReady(id);
        return stored.chat.provider === provider ? stored : yield* new ModelUnavailable({ provider });
      });

      const removeFilesOf = (id: ChatId, messages: ReadonlyArray<Pick<NewMessage, "parts">>) =>
        files.remove(
          id,
          messages.flatMap(({ parts }) => filesIn(parts)),
        );

      const startTurn = Effect.fnUntraced(function* (
        stored: StoredChat,
        driver: AgentProviderDriver,
        model: ModelChoice,
        prompt: ChatMessage | null,
        begin: (draft: Draft) => Effect.Effect<ReadonlyArray<ChatMessage>, never, CurrentActor>,
      ) {
        const chatId = stored.chat.id;
        const queued = steeringIds.has(chatId) ? yield* store.queue(chatId) : [];
        const draft: Draft = { id: yield* ids.next, revision: 0, parts: [], steeredIds: [] };
        const turnId = yield* ids.next;
        drafts.set(chatId, draft);
        const messages = yield* saveUnsaved(chatId).pipe(
          Effect.andThen(store.startTurn(chatId, turnId, prompt)),
          Effect.andThen(begin(draft)),
          Effect.tap(listChanged),
          Effect.onError(() => {
            drafts.delete(chatId);
            return listChanged;
          }),
        );
        const inbox = yield* Queue.unbounded<NewMessage>();
        yield* Queue.offerAll(
          inbox,
          queued.filter((each) => isSteering(chatId, each.id)),
        );
        inboxes.set(chatId, inbox);
        yield* FiberMap.run(turns, chatId, takeTurn(stored, driver, turnId, messages, model, inbox));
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
          driver,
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
              : fromUser(messages);
          }),
        );
      });

      const replyTo: (
        id: ChatId,
        causes: ReadonlyArray<ProcessEnded>,
      ) => Effect.Effect<void, ChatNotFound | ModelUnavailable> = Effect.fnUntraced(function* (id, causes) {
        if (causes.length === 0 || drafts.has(id)) return;
        const stored = yield* find(id);
        const { provider, model, effort } = stored.chat;
        if (model === null || Option.isNone(stored.session) || stored.pendingRewind !== null) return;
        const choice: ModelChoice = { provider, model, effort };
        const driver = yield* driverFor(choice);
        const updates = undeliveredUpdates(yield* store.messages(id));
        if (updates.length === 0 || !automaticReplies.claim(id, causes)) return;
        const actor = { _tag: "Agent", id: provider } as const;
        yield* startTurn(
          stored,
          driver,
          choice,
          null,
          Effect.fnUntraced(function* (draft) {
            yield* audit.record({ actor, action: "ReplyToProcesses", target: id });
            yield* publish(id, { _tag: "DraftStarted", messages: [], draft });
            return updates;
          }),
        ).pipe(Effect.provideService(CurrentActor, actor));
      });

      const reportEnding = ({ chatId, update }: EndedProcess) => {
        const reply = rewoundPeriods.unlessRewound(chatId, replyTo(chatId, [update]));
        return exclusively(
          chatId,
          Effect.gen(function* () {
            if (rewoundPeriods.includes(chatId, update.startedAt) || Option.isNone(yield* store.find(chatId)))
              return;
            const id = yield* ids.next;
            const inbox = inboxes.get(chatId);
            if (inbox) {
              processUpdates.set(chatId, new Map(processUpdates.get(chatId)).set(id, update));
              yield* Queue.offer(inbox, { id, parts: [update] });
            } else {
              yield* addProcessUpdate(chatId, id, update);
              if (update.ending._tag !== "Interrupted") yield* reply;
            }
          }),
        );
      };

      const compose = Effect.fnUntraced(function* (chatId: ChatId, prompt: ChatPrompt) {
        const added = yield* images.addFromUser(chatId, prompt.images);
        return { id: yield* ids.next, parts: partsOf(prompt.text, added) } satisfies NewMessage;
      });

      const sendNow = Effect.fnUntraced(function* (id: ChatId, message: NewMessage, model: ModelChoice) {
        const stored = yield* findFor(id, model);
        yield* store.saveModel(id, model);
        return yield* deliver(stored, yield* driverFor(model), message, model);
      });

      const sendNext = (id: ChatId): Effect.Effect<void, SendError> =>
        Effect.gen(function* () {
          if (drafts.has(id) || !(runningQueues.has(id) || steeringIds.has(id))) return;
          const [next] = yield* queuedIn(id);
          if (next) yield* Effect.provideService(sendNow(id, next, next.model), CurrentActor, next.actor);
          yield* publishQueue(id);
        }).pipe(Effect.onError(() => pauseQueue(id)));

      const advanceQueue = (id: ChatId) => Effect.andThen(publishQueue(id), sendNext(id));

      const declineForSteer = Effect.fnUntraced(function* (chatId: ChatId) {
        const queued = steeringIds.has(chatId) ? yield* store.queue(chatId) : [];
        const steer = queued.find(({ id }) => isSteering(chatId, id));
        if (!steer) return false;
        return yield* Effect.provideService(approvals.declineAll(chatId), CurrentActor, steer.actor);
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
        yield* audit.record({ actor, action: steer ? "SteerMessage" : "QueueMessage", target: id });
        yield* store.addQueued(id, { ...message, model, actor });
        if (steer) yield* startSteer(id, message);
        else if (isFirst) runningQueues.add(id);
        yield* Effect.ignoreCause(advanceQueue(id), { log: true });
      });

      const unsavedAfter = (chatId: ChatId, messages: ReadonlyArray<ChatMessage>) => {
        const reply = unsaved.get(chatId);
        return reply && !messages.some(({ id }) => id === reply.id) ? [reply] : [];
      };

      const get = (id: ChatId) =>
        Effect.gen(function* () {
          const { chat } = yield* find(id);
          const messages = yield* store.messages(id);
          const detail: ChatDetail = {
            chat,
            messages: [...messages, ...unsavedAfter(id, messages).map(withUnsavedNotice)],
            draft: drafts.get(id) ?? null,
            queue: yield* queueOf(id),
            approvals: approvals.pending(id),
            processes: processes.overview(id),
          };
          return detail;
        });

      const publishSnapshot = (id: ChatId) =>
        withTitleHeld(
          id,
          Effect.flatMap(get(id), (detail) => publish(id, { _tag: "Snapshot", detail })),
        ).pipe(Effect.ignoreCause({ log: true }));

      const findCopy = (chat: Chat) => {
        const id = copyIdOf(chat);
        return id === null ? Effect.succeedNone : worktrees.find(id);
      };

      const stopTurn = Effect.fnUntraced(function* ({ id, provider }: Chat) {
        yield* pauseQueue(id);
        if (!(yield* FiberMap.has(turns, id))) return false;
        yield* FiberMap.remove(turns, id);
        yield* finish(id, provider, { _tag: "Stopped" });
        return true;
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
          const saved = yield* store.messages(id);
          const found = planRewind([...saved, ...unsavedAfter(id, saved)], yield* store.turns(id), messageId);
          if (Option.isNone(found)) {
            yield* cancel;
            return false;
          }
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
          automaticReplies.reset(id);
          yield* approvals.forget(id);
          yield* cleanups.start;
          yield* publishSnapshot(id);
          yield* listChanged;
          yield* processes.forgetSince(id, since);
          yield* removeFilesOf(id, [...removed, ...queued]);
          return true;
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
        replaceIn: (chat: Chat) => Effect.Effect<StoredQueuedMessage | null, E>,
      ) {
        const found = yield* find(id);
        const unfinished = found.pendingRewind?.messageId === messageId ? found.pendingRewind : null;
        const { chat } = unfinished ? found : yield* findReady(id);
        const turnStarts = yield* store.turns(id);
        if (!turnStarts.some((turn) => turn.messageId === messageId)) return false;
        const replacement = yield* replaceIn(chat);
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
        return yield* finishRewind(yield* find(id), pending, unfinished !== null).pipe(
          Effect.onError(() => pauseQueue(id)),
        );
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
                drafts.delete(id);
                unsaved.delete(id);
                rewoundPeriods.reset(id);
                automaticReplies.reset(id);
                yield* approvals.forget(id);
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
        yield* store
          .append(chatId, { ...reply, parts: endParts(reply.parts, { _tag: "Stopped" }) }, "unread")
          .pipe(Effect.ignoreCause({ log: true }));
      }

      yield* approvals.changes.pipe(
        Stream.runForEach(
          Effect.fnUntraced(function* (id) {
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

      yield* processes.endings.pipe(
        Stream.runForEach((ended) =>
          FiberSet.run(advances, Effect.ignoreCause(reportEnding(ended), { log: true })),
        ),
        keepRunning("Reporting ended processes"),
        Effect.forkScoped,
      );

      yield* copyHeads.changes.pipe(
        Stream.runForEach(() => listChanged),
        keepRunning("Following copy heads"),
        Effect.forkScoped,
      );

      for (const id of yield* store.pendingRewinds) {
        yield* FiberSet.run(advances, Effect.ignoreCause(exclusively(id, findReady(id)), { log: true }));
      }

      const currentStatus = ({ id, status }: ChatSummary): ChatStatus => {
        if (!drafts.has(id)) return status;
        return approvals.pending(id).length > 0 ? "waiting" : "replying";
      };

      const currentHead = (chat: ChatSummary) => {
        const copy = copyIdOf(chat);
        return (copy === null ? undefined : copyHeads.get(copy)) ?? chat.head;
      };

      return Chats.of({
        list: Effect.map(store.list, (chats) =>
          chats.map((chat) => ({ ...chat, status: currentStatus(chat), head: currentHead(chat) })),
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
              if (!queued || isSteering(id, messageId)) return;
              if (drafts.has(id)) {
                yield* audit.record({ actor: yield* CurrentActor, action: "SteerMessage", target: id });
                yield* startSteer(id, queued);
                yield* Effect.ignoreCause(advanceQueue(id), { log: true });
              } else {
                yield* sendNow(id, queued, queued.model).pipe(
                  Effect.andThen(publishQueue(id)),
                  Effect.onError(() => pauseQueue(id)),
                );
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
        edit: Effect.fn("Chats.edit")((id, messageId, prompt, model) =>
          exclusively(
            id,
            Effect.gen(function* () {
              const actor = yield* CurrentActor;
              const replaceIn = Effect.fnUntraced(function* ({ provider }: Chat) {
                if (provider !== model.provider)
                  return yield* new ModelUnavailable({ provider: model.provider });
                yield* driverFor(model);
                return { ...(yield* compose(id, prompt)), model, actor };
              });
              const edited = yield* rewindTo(id, messageId, replaceIn);
              if (edited) yield* Effect.ignoreCause(advanceQueue(id), { log: true });
              return edited;
            }),
          ).pipe(Effect.uninterruptible),
        ),
        rewind: Effect.fn("Chats.rewind")((id, messageId) =>
          exclusively(
            id,
            rewindTo(id, messageId, () => Effect.succeed(null)),
          ),
        ),
        retrySetup: Effect.fn("Chats.retrySetup")((id) =>
          exclusively(
            id,
            Effect.gen(function* () {
              if (drafts.has(id)) return yield* new ChatBusy({ chatId: id });
              const stored = yield* findReady(id);
              const { provider, model, effort } = stored.chat;
              if (stored.pendingBase === null || (yield* store.turns(id)).length === 0) return;
              if (model === null) return yield* new ModelUnavailable({ provider });
              const choice: ModelChoice = { provider, model, effort };
              yield* startTurn(
                stored,
                yield* driverFor(choice),
                choice,
                null,
                Effect.fnUntraced(function* () {
                  const messages = yield* store.messages(id);
                  const last = messages.at(-1);
                  if (last?.role === "assistant") yield* store.removeMessage(last.id);
                  yield* audit.record({ actor: yield* CurrentActor, action: "RetrySetup", target: id });
                  yield* publishSnapshot(id);
                  return fromUser(messages);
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
        markRead: (id) => Effect.andThen(store.markRead(id), listChanged),
        listChanges: Stream.unwrap(
          Effect.map(PubSub.subscribe(listed), (subscription) =>
            Stream.concat(Stream.make(undefined), Stream.fromSubscription(subscription)),
          ),
        ),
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
