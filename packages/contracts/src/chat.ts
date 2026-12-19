import { Schema, Struct } from "effect";
import { AgentActionKind, AgentQuestion, Approval, QuestionAnswers } from "./access.ts";
import { AgentProviderId, ModelId } from "./agent.ts";
import { LineTotals } from "./diff.ts";
import { SourceError, SourceUnavailable } from "./errors.ts";
import { Generation, GenerationEnded } from "./generation.ts";
import { EntryRef, FileId, ProjectId, SubagentId } from "./ids.ts";
import { PagePart, StoredPage } from "./page.ts";
import { AgentProcess, ProcessEnded } from "./process.ts";
import { RepositoryHead } from "./repository.ts";
import { StartedStep } from "./step.ts";

export const ChatId = Schema.String.pipe(Schema.brand("ChatId"));
export type ChatId = typeof ChatId.Type;

export const Chat = Schema.Struct({
  id: ChatId,
  projectId: ProjectId,
  workingProjectId: Schema.NullOr(ProjectId),
  provider: AgentProviderId,
  model: Schema.NullOr(ModelId),
  effort: Schema.NullOr(Schema.String),
  title: Schema.String,
  createdAt: Schema.Number,
  updatedAt: Schema.Number,
});
export type Chat = typeof Chat.Type;

export const ChatNaming = Schema.Struct({
  enabled: Schema.Boolean,
  model: Schema.NullOr(Schema.Struct({ provider: AgentProviderId, model: ModelId })),
});
export type ChatNaming = typeof ChatNaming.Type;

export const ChatNamingFailure = Schema.Struct({ model: Schema.String, reason: Schema.String });
export type ChatNamingFailure = typeof ChatNamingFailure.Type;

export const copyIdOf = ({ projectId, workingProjectId }: Chat) =>
  workingProjectId === projectId ? null : workingProjectId;

export const SettledChatStatus = Schema.Literals(["idle", "interrupted", "failed"]);
export type SettledChatStatus = typeof SettledChatStatus.Type;

export const ChatStatus = Schema.Literals(["waiting", "asking", "replying", ...SettledChatStatus.literals]);
export type ChatStatus = typeof ChatStatus.Type;

export const isMidReply = (status: ChatStatus) =>
  status === "replying" || status === "waiting" || status === "asking";

export const ChatSummary = Schema.Struct({
  ...Chat.fields,
  status: ChatStatus,
  unread: Schema.Boolean,
  head: Schema.NullOr(RepositoryHead),
});
export type ChatSummary = typeof ChatSummary.Type;

export const MAX_PROMPT_IMAGES = 10;
export const MAX_AGENT_IMAGE_BYTES = 3.75 * 1024 ** 2;
export const MAX_PREVIEW_BYTES = 512 * 1024;

const imageBytes = (limit: number) =>
  Schema.Uint8Array.check(Schema.makeFilter(({ length }) => length <= limit || "Must be a smaller image"));

export const PromptImage = Schema.Struct({
  content: imageBytes(MAX_AGENT_IMAGE_BYTES),
  preview: Schema.NullOr(imageBytes(MAX_PREVIEW_BYTES)),
});
export type PromptImage = typeof PromptImage.Type;

export const ChatPrompt = Schema.Struct({
  text: Schema.String,
  images: Schema.Array(PromptImage).check(Schema.isMaxLength(MAX_PROMPT_IMAGES)),
}).check(
  Schema.makeFilter(
    ({ text, images }) => text !== "" || images.length > 0 || "Must have some text or an image",
  ),
);
export type ChatPrompt = typeof ChatPrompt.Type;

export const StoredImage = Schema.Struct({
  file: FileId,
  preview: Schema.optionalKey(FileId),
});
export type StoredImage = typeof StoredImage.Type;

export const ImageState = Schema.Union([
  Schema.TaggedStruct("Generating", {}),
  Schema.TaggedStruct("Ready", StoredImage.fields),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type ImageState = typeof ImageState.Type;

export const EditedFile = Schema.Struct({
  ref: EntryRef,
  path: Schema.String,
  ...LineTotals.fields,
});
export type EditedFile = typeof EditedFile.Type;

export const StepVerb = Schema.Literals([
  "Check",
  "Create",
  "Edit",
  "Get",
  "List",
  "Read",
  "Search",
  "Search for",
  "Start",
  "Stop",
  "Use",
]);
export type StepVerb = typeof StepVerb.Type;

export const StepTitle = Schema.Union([
  Schema.TaggedStruct("Command", { command: Schema.String, withSecrets: Schema.Boolean }),
  Schema.TaggedStruct("Phrase", { verb: StepVerb, object: Schema.String }),
]);
export type StepTitle = typeof StepTitle.Type;

const StepKind = Schema.Literals([...AgentActionKind.literals, "Setup"]);

const LegacyStepTitle = Schema.String;

const CompactionTokens = Schema.Struct({ before: Schema.Number, after: Schema.Number });

export const CompactionPart = Schema.TaggedStruct("Compaction", {
  status: Schema.Literals(["running", "done", "failed"]),
  requested: Schema.optionalKey(Schema.Boolean),
  tokens: Schema.optionalKey(CompactionTokens),
});
export type CompactionPart = typeof CompactionPart.Type;

export const CompactionMeasured = Schema.TaggedStruct("CompactionMeasured", { tokens: CompactionTokens });
export type CompactionMeasured = typeof CompactionMeasured.Type;

export const FreshContextPart = Schema.TaggedStruct("FreshContext", {
  status: Schema.Literals(["running", "done"]),
});
export type FreshContextPart = typeof FreshContextPart.Type;

export const PullRequestMerged = Schema.TaggedStruct("PullRequestMerged", {
  number: Schema.Number,
  target: Schema.String,
  by: Schema.Literals(["User", "Unknown"]),
});
export type PullRequestMerged = typeof PullRequestMerged.Type;

const contextFull = Schema.optionalKey(Schema.Boolean);

const subagent = {
  ...StartedStep.fields,
  id: SubagentId,
  title: Schema.String,
  startedAt: Schema.Number,
};

const ToolOutcome = Schema.Literals(["done", "failed", "declined", "blocked", "stopped"]);

export const SubagentOutcome = Schema.Literals(["done", "failed", "stopped"]);
export type SubagentOutcome = typeof SubagentOutcome.Type;

const tookMs = Schema.optionalKey(Schema.Number);

const QuestionsOutcome = Schema.Literals(["answered", "skipped", "stopped"]);

const askedQuestions = { id: Schema.String, questions: Schema.Array(AgentQuestion) };

export const MessagePart = Schema.Union([
  Schema.TaggedStruct("Text", { text: Schema.String }),
  Schema.TaggedStruct("Thinking", { text: Schema.String, tookMs }),
  Schema.TaggedStruct("Tool", {
    ...StartedStep.fields,
    title: Schema.Union([StepTitle, LegacyStepTitle]),
    action: Schema.optionalKey(StepKind),
    status: Schema.Literals(["running", ...ToolOutcome.literals, "interrupted"]),
    edits: Schema.optionalKey(Schema.Array(EditedFile)),
    error: Schema.optionalKey(Schema.String),
    runningSince: Schema.optionalKey(Schema.Number),
    tookMs,
  }),
  Schema.TaggedStruct("Subagent", {
    ...subagent,
    status: Schema.Literals(["running", ...SubagentOutcome.literals, "interrupted", "continued"]),
    endedAt: Schema.optionalKey(Schema.Number),
    report: Schema.optionalKey(Schema.String),
    inBackground: Schema.optionalKey(Schema.Boolean),
  }),
  Schema.TaggedStruct("Questions", {
    ...askedQuestions,
    status: Schema.Literals(["waiting", ...QuestionsOutcome.literals, "interrupted"]),
    answers: Schema.optionalKey(QuestionAnswers),
  }),
  Schema.TaggedStruct("Image", { id: Schema.String, state: ImageState }),
  Generation,
  PagePart,
  ProcessEnded,
  GenerationEnded,
  PullRequestMerged,
  CompactionPart,
  FreshContextPart,
  Schema.TaggedStruct("Stopped", { contextFull }),
  Schema.TaggedStruct("Interrupted", { contextFull }),
  Schema.TaggedStruct("Failed", { message: Schema.String, contextFull }),
]);
export type MessagePart = typeof MessagePart.Type;
export type SubagentPart = Extract<MessagePart, { readonly _tag: "Subagent" }>;
export type ToolPart = Extract<MessagePart, { readonly _tag: "Tool" }>;
export type QuestionsPart = Extract<MessagePart, { readonly _tag: "Questions" }>;

export type UpdatePart = ProcessEnded | GenerationEnded | PullRequestMerged;

export const isUpdatePart = (part: MessagePart): part is UpdatePart =>
  part._tag === "ProcessEnded" || part._tag === "GenerationEnded" || part._tag === "PullRequestMerged";

export const imagesIn = (parts: ReadonlyArray<MessagePart>): ReadonlyArray<StoredImage> =>
  parts.flatMap((part) => (part._tag === "Image" && part.state._tag === "Ready" ? [part.state] : []));

export const isCreatingPage = (part: MessagePart): part is PagePart =>
  part._tag === "Page" && part.state._tag === "Creating";

export const isCompacting = (part: MessagePart): part is CompactionPart =>
  part._tag === "Compaction" && part.status === "running";

export const isRequestedCompaction = (part: MessagePart): part is CompactionPart =>
  part._tag === "Compaction" && part.requested === true;

export const isStartingFresh = (part: MessagePart): part is FreshContextPart =>
  part._tag === "FreshContext" && part.status === "running";

export const isSubagentRunning = (part: MessagePart): part is SubagentPart =>
  part._tag === "Subagent" && part.status === "running";

export const isToolUnfinished = (part: MessagePart): part is ToolPart & { readonly status: "running" } =>
  part._tag === "Tool" && part.status === "running";

export const isAskingQuestions = (part: MessagePart): part is QuestionsPart =>
  part._tag === "Questions" && part.status === "waiting";

export const endTool = (tool: ToolPart, status: "stopped" | "interrupted"): ToolPart => ({
  ...Struct.omit(tool, ["runningSince", "tookMs"]),
  status,
});

export const filesIn = (parts: ReadonlyArray<MessagePart>) =>
  parts.flatMap((part) => {
    if (part._tag === "GenerationEnded") return part.result._tag === "Ready" ? [part.result.file] : [];
    if ((part._tag !== "Image" && part._tag !== "Page") || part.state._tag !== "Ready") return [];
    const { state } = part;
    return "preview" in state && state.preview ? [state.file, state.preview] : [state.file];
  });

export const TurnTiming = Schema.Struct({ workedMs: Schema.Number, waitedMs: Schema.Number });
export type TurnTiming = typeof TurnTiming.Type;

export const ChatMessage = Schema.Struct({
  id: Schema.String,
  role: Schema.Literals(["user", "assistant"]),
  parts: Schema.Array(MessagePart),
  startedAt: Schema.NullOr(Schema.Number),
  createdAt: Schema.Number,
  startsTurn: Schema.Boolean,
  turnTiming: Schema.NullOr(TurnTiming),
});
export type ChatMessage = typeof ChatMessage.Type;

export const isUpdate = ({ parts }: ChatMessage) => parts.length > 0 && parts.every(isUpdatePart);

const findLatest = (messages: ReadonlyArray<ChatMessage>) => {
  const latest = messages.findLast(({ parts }) => !parts.every(isUpdatePart));
  return { latest, ending: latest?.parts.at(-1) };
};

export const findContextFull = (messages: ReadonlyArray<ChatMessage>) => {
  const { latest, ending } = findLatest(messages);
  return ending && "contextFull" in ending && ending.contextFull ? latest : undefined;
};

export const findInterrupted = (messages: ReadonlyArray<ChatMessage>) => {
  const { latest, ending } = findLatest(messages);
  return ending?._tag === "Interrupted" && !ending.contextFull ? latest : undefined;
};

export const Draft = Schema.Struct({
  id: Schema.String,
  revision: Schema.Number,
  startedAt: Schema.Number,
  thinkingSince: Schema.NullOr(Schema.Number),
  parts: Schema.Array(MessagePart),
  steeredIds: Schema.Array(Schema.String),
});
export type Draft = typeof Draft.Type;

export const isSteerable = (draft: Draft | null | undefined) => !draft?.parts.some(isRequestedCompaction);

const toolMoment = { id: Schema.String, at: Schema.Number };

export const DraftChange = Schema.Union([
  Schema.TaggedStruct("TextStarted", {}),
  Schema.TaggedStruct("TextAppended", { text: Schema.String }),
  Schema.TaggedStruct("ThinkingStarted", { at: Schema.Number }),
  Schema.TaggedStruct("ThinkingAppended", { text: Schema.String }),
  Schema.TaggedStruct("ThinkingFinished", { at: Schema.Number }),
  Schema.TaggedStruct("ToolStarted", {
    ...StartedStep.fields,
    title: StepTitle,
    action: Schema.optionalKey(StepKind),
  }),
  Schema.TaggedStruct("ToolRunning", toolMoment),
  Schema.TaggedStruct("ToolPaused", toolMoment),
  Schema.TaggedStruct("ToolFinished", {
    ...toolMoment,
    status: ToolOutcome,
    title: Schema.optionalKey(StepTitle),
    edits: Schema.optionalKey(Schema.Array(EditedFile)),
    error: Schema.optionalKey(Schema.String),
  }),
  Schema.TaggedStruct("SubagentStarted", subagent),
  Schema.TaggedStruct("SubagentBackgrounded", { id: SubagentId }),
  Schema.TaggedStruct("SubagentFinished", {
    id: SubagentId,
    status: SubagentOutcome,
    endedAt: Schema.Number,
    report: Schema.optionalKey(Schema.String),
  }),
  Schema.TaggedStruct("QuestionsAsked", askedQuestions),
  Schema.TaggedStruct("QuestionsEnded", {
    id: Schema.String,
    status: QuestionsOutcome,
    answers: Schema.optionalKey(QuestionAnswers),
  }),
  Schema.TaggedStruct("ImageStarted", { id: Schema.String }),
  Schema.TaggedStruct("ImageFinished", { id: Schema.String, state: ImageState }),
  Schema.TaggedStruct("PageStarted", { id: Schema.String, title: Schema.String }),
  Schema.TaggedStruct("PageShown", { id: Schema.String, page: StoredPage }),
  CompactionPart,
  CompactionMeasured,
  FreshContextPart,
  ProcessEnded,
  Generation,
  GenerationEnded,
]);
export type DraftChange = typeof DraftChange.Type;

const append = (
  parts: ReadonlyArray<MessagePart>,
  tag: "Text" | "Thinking",
  text: string,
): ReadonlyArray<MessagePart> => {
  if (text === "") return parts;
  const last = parts.at(-1);
  return last?._tag === tag
    ? [...parts.slice(0, -1), { ...last, text: last.text + text }]
    : [...parts, { _tag: tag, text }];
};

const updateStatus = (
  parts: ReadonlyArray<MessagePart>,
  change: CompactionPart | FreshContextPart,
): ReadonlyArray<MessagePart> => {
  const isCurrent = (part: MessagePart) => part._tag === change._tag && part.status === "running";
  return parts.some(isCurrent)
    ? parts.map((part) => (isCurrent(part) ? { ...part, ...change } : part))
    : [...parts, change];
};

const updateTool = (
  parts: ReadonlyArray<MessagePart>,
  id: string,
  update: (tool: ToolPart) => ToolPart,
): ReadonlyArray<MessagePart> =>
  parts.map((part) => (part._tag === "Tool" && part.id === id ? update(part) : part));

const pauseTool = ({ runningSince, ...tool }: ToolPart, at: number): ToolPart =>
  runningSince === undefined ? tool : { ...tool, tookMs: (tool.tookMs ?? 0) + at - runningSince };

const isFromSubagent = (part: MessagePart) => "startedBy" in part && part.startedBy !== undefined;

const finishThinking = ({ parts, thinkingSince }: Draft, at: number): ReadonlyArray<MessagePart> => {
  const index = parts.findLastIndex((part) => !isFromSubagent(part));
  const last = parts[index];
  return thinkingSince !== null && last?._tag === "Thinking"
    ? parts.with(index, { ...last, tookMs: (last.tookMs ?? 0) + at - thinkingSince })
    : parts;
};

const changeParts = (
  parts: ReadonlyArray<MessagePart>,
  change: Exclude<DraftChange, { readonly _tag: "ThinkingFinished" }>,
): ReadonlyArray<MessagePart> => {
  switch (change._tag) {
    case "TextStarted":
      return parts.at(-1)?._tag === "Text" ? append(parts, "Text", "\n\n") : parts;
    case "TextAppended":
      return append(parts, "Text", change.text);
    case "ThinkingStarted":
      return parts.at(-1)?._tag === "Thinking" ? append(parts, "Thinking", "\n\n") : parts;
    case "ThinkingAppended":
      return append(parts, "Thinking", change.text);
    case "ToolStarted":
      return [...parts, { ...change, _tag: "Tool", status: "running" }];
    case "ToolRunning":
      return updateTool(parts, change.id, (tool) => ({ ...tool, runningSince: change.at }));
    case "ToolPaused":
      return updateTool(parts, change.id, (tool) => pauseTool(tool, change.at));
    case "ToolFinished": {
      const { at, ...finished } = change;
      return updateTool(parts, change.id, (tool) =>
        tool.status === "stopped" && change.status === "failed"
          ? tool
          : { ...pauseTool(tool, at), ...finished, _tag: "Tool" },
      );
    }
    case "SubagentStarted": {
      const started = { ...change, _tag: "Subagent", status: "running" } as const;
      const isSame = (part: MessagePart) => part._tag === "Subagent" && part.id === change.id;
      return parts.some(isSame) ? parts.map((part) => (isSame(part) ? started : part)) : [...parts, started];
    }
    case "SubagentBackgrounded":
      return parts.map((part) =>
        part._tag === "Subagent" && part.id === change.id ? { ...part, inBackground: true } : part,
      );
    case "SubagentFinished":
      return parts.map((part) => {
        if (part._tag === "Subagent" && part.id === change.id)
          return { ...part, ...change, _tag: "Subagent" };
        return isToolUnfinished(part) && part.startedBy === change.id ? endTool(part, "stopped") : part;
      });
    case "QuestionsAsked":
      return [...parts, { ...change, _tag: "Questions", status: "waiting" }];
    case "QuestionsEnded":
      return parts.map((part) =>
        part._tag === "Questions" && part.id === change.id ? { ...part, ...change, _tag: "Questions" } : part,
      );
    case "ImageStarted":
      return [...parts, { _tag: "Image", id: change.id, state: { _tag: "Generating" } }];
    case "ImageFinished":
      return parts.map((part) =>
        part._tag === "Image" && part.id === change.id ? { ...part, state: change.state } : part,
      );
    case "PageStarted":
      return [...parts, { ...change, _tag: "Page", state: { _tag: "Creating" } }];
    case "PageShown":
      return parts.map((part) =>
        part._tag === "Page" && part.id === change.id
          ? { ...part, state: { _tag: "Ready", ...change.page } }
          : part,
      );
    case "Compaction":
    case "FreshContext":
      return updateStatus(parts, change);
    case "CompactionMeasured": {
      const latest = parts.findLast((part) => part._tag === "Compaction");
      return parts.map((part) => (part === latest ? { ...latest, tokens: change.tokens } : part));
    }
    case "ProcessEnded":
    case "Generation":
    case "GenerationEnded":
      return [...parts, change];
  }
};

const thinkingSinceAfter = (change: DraftChange, since: number | null) => {
  switch (change._tag) {
    case "ThinkingStarted":
      return change.at;
    case "ThinkingFinished":
    case "TextStarted":
    case "TextAppended":
    case "Compaction":
    case "QuestionsAsked":
      return null;
    case "ToolStarted":
      return change.startedBy === undefined ? null : since;
    default:
      return since;
  }
};

const applyDraftChange = (draft: Draft, change: DraftChange): Draft => ({
  ...draft,
  thinkingSince: thinkingSinceAfter(change, draft.thinkingSince),
  parts:
    change._tag === "ThinkingFinished" ? finishThinking(draft, change.at) : changeParts(draft.parts, change),
});

export const applyDraftChanges = (draft: Draft, changes: ReadonlyArray<DraftChange>): Draft =>
  changes.reduce(applyDraftChange, { ...draft, revision: draft.revision + 1 });

export const QueuedMessage = Schema.Struct({
  id: Schema.String,
  role: Schema.Literal("user"),
  parts: Schema.Array(MessagePart),
  steering: Schema.Boolean,
});
export type QueuedMessage = typeof QueuedMessage.Type;

export const ChatQueue = Schema.Struct({
  messages: Schema.Array(QueuedMessage),
  paused: Schema.Boolean,
});
export type ChatQueue = typeof ChatQueue.Type;

export const ContextSize = Schema.Struct({
  tokens: Schema.Number,
  limit: Schema.optionalKey(Schema.Number),
  measuredAt: Schema.Number,
});
export type ContextSize = typeof ContextSize.Type;

export const MessageSuggestion = Schema.Struct({ messageId: Schema.String, text: Schema.String });
export type MessageSuggestion = typeof MessageSuggestion.Type;

const ChatState = Schema.Struct({
  chat: Chat,
  context: Schema.NullOr(ContextSize),
  draft: Schema.NullOr(Draft),
  queue: ChatQueue,
  approvals: Schema.Array(Approval),
  processes: Schema.Array(AgentProcess),
  suggestion: Schema.NullOr(MessageSuggestion),
});

export const ChatDetail = Schema.Struct({
  ...ChatState.fields,
  historyRevision: Schema.NullOr(Schema.Number),
  messages: Schema.Array(ChatMessage),
});
export type ChatDetail = typeof ChatDetail.Type;

export const ChatEvent = Schema.Union([
  Schema.TaggedStruct("Snapshot", { detail: ChatDetail }),
  Schema.TaggedStruct("HistoryUnchanged", { state: ChatState }),
  Schema.TaggedStruct("TitleChanged", { title: Schema.String }),
  Schema.TaggedStruct("ContextChanged", { context: Schema.NullOr(ContextSize) }),
  Schema.TaggedStruct("DraftStarted", { messages: Schema.Array(ChatMessage), draft: Draft }),
  Schema.TaggedStruct("DraftChanged", {
    id: Schema.String,
    revision: Schema.Number,
    changes: Schema.Array(DraftChange),
  }),
  Schema.TaggedStruct("MessageChanged", { message: ChatMessage }),
  Schema.TaggedStruct("QueueChanged", { queue: ChatQueue }),
  Schema.TaggedStruct("ApprovalsChanged", { approvals: Schema.Array(Approval) }),
  Schema.TaggedStruct("ProcessesChanged", { processes: Schema.Array(AgentProcess) }),
  Schema.TaggedStruct("SuggestionChanged", { suggestion: Schema.NullOr(MessageSuggestion) }),
]);
export type ChatEvent = typeof ChatEvent.Type;

export const RemovedChats = Schema.Struct({
  deleted: Schema.Array(ChatId),
  kept: Schema.Array(EntryRef),
});
export type RemovedChats = typeof RemovedChats.Type;

export class ChatNotFound extends Schema.TaggedError<ChatNotFound>()("ChatNotFound", {
  chatId: ChatId,
}) {
  override get message() {
    return "This chat no longer exists.";
  }
}

export const ChatFileError = Schema.Union([ChatNotFound, SourceUnavailable, SourceError]);
export type ChatFileError = typeof ChatFileError.Type;

export class UnsupportedChatImage extends Schema.TaggedError<UnsupportedChatImage>()(
  "UnsupportedChatImage",
  {},
) {
  override get message() {
    return "Use PNG, JPEG, GIF or WebP";
  }
}

export class ChatImagesUnsaved extends Schema.TaggedError<ChatImagesUnsaved>()("ChatImagesUnsaved", {}) {
  override get message() {
    return "Couldn’t save the images";
  }
}

export const ChatPromptError = Schema.Union([UnsupportedChatImage, ChatImagesUnsaved]);
export type ChatPromptError = typeof ChatPromptError.Type;

export class ChatBusy extends Schema.TaggedError<ChatBusy>()("ChatBusy", {
  chatId: ChatId,
}) {
  override get message() {
    return "The agent is still replying in this chat.";
  }
}

export class RewindFailed extends Schema.TaggedError<RewindFailed>()("RewindFailed", {
  reason: Schema.String,
  unfinished: Schema.Boolean,
}) {
  override get message() {
    return `${this.unfinished ? "Couldn’t finish deleting" : "Nothing was deleted"}. ${this.reason}`;
  }
}

export class ModelUnavailable extends Schema.TaggedError<ModelUnavailable>()("ModelUnavailable", {
  provider: AgentProviderId,
}) {
  override get message() {
    return "Model unavailable";
  }
}

export const ChatSendError = Schema.Union([ChatNotFound, ModelUnavailable, RewindFailed]);
export type ChatSendError = typeof ChatSendError.Type;
