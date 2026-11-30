import { Schema } from "effect";
import { AgentActionKind, Approval } from "./access.ts";
import { AgentProviderId, ModelId } from "./agent.ts";
import { SourceError, SourceUnavailable } from "./errors.ts";
import { EntryRef, FileId, ProjectId } from "./ids.ts";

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

export const ChatTitleSource = Schema.Union([
  Schema.TaggedStruct("Automatic", {}),
  Schema.TaggedStruct("Model", { provider: AgentProviderId, model: ModelId }),
  Schema.TaggedStruct("FirstMessage", {}),
]);
export type ChatTitleSource = typeof ChatTitleSource.Type;

export const copyIdOf = ({ projectId, workingProjectId }: Chat) =>
  workingProjectId === projectId ? null : workingProjectId;

export const SettledChatStatus = Schema.Literals(["idle", "unread", "failed"]);
export type SettledChatStatus = typeof SettledChatStatus.Type;

export const ChatStatus = Schema.Literals(["waiting", "replying", ...SettledChatStatus.literals]);
export type ChatStatus = typeof ChatStatus.Type;

export const ChatSummary = Schema.Struct({
  ...Chat.fields,
  status: ChatStatus,
});
export type ChatSummary = typeof ChatSummary.Type;

export const ImageState = Schema.Union([
  Schema.TaggedStruct("Generating", {}),
  Schema.TaggedStruct("Ready", { file: FileId }),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type ImageState = typeof ImageState.Type;

export const Hunk = Schema.Array(Schema.String);
export type Hunk = typeof Hunk.Type;

export const EditedFile = Schema.Struct({
  ref: EntryRef,
  path: Schema.String,
  added: Schema.Number,
  removed: Schema.Number,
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

export const MessagePart = Schema.Union([
  Schema.TaggedStruct("Text", { text: Schema.String }),
  Schema.TaggedStruct("Thinking", { text: Schema.String }),
  Schema.TaggedStruct("Tool", {
    id: Schema.String,
    title: Schema.Union([StepTitle, LegacyStepTitle]),
    action: Schema.optionalKey(StepKind),
    status: Schema.Literals(["running", "done", "failed"]),
    edits: Schema.optionalKey(Schema.Array(EditedFile)),
  }),
  Schema.TaggedStruct("Image", { id: Schema.String, state: ImageState }),
  Schema.TaggedStruct("Stopped", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type MessagePart = typeof MessagePart.Type;

export const ChatMessage = Schema.Struct({
  id: Schema.String,
  role: Schema.Literals(["user", "assistant"]),
  parts: Schema.Array(MessagePart),
  createdAt: Schema.Number,
});
export type ChatMessage = typeof ChatMessage.Type;

export const Draft = Schema.Struct({
  id: Schema.String,
  revision: Schema.Number,
  parts: Schema.Array(MessagePart),
  steered: Schema.Array(Schema.String),
});
export type Draft = typeof Draft.Type;

export const DraftChange = Schema.Union([
  Schema.TaggedStruct("TextAppended", { text: Schema.String }),
  Schema.TaggedStruct("ThinkingStarted", {}),
  Schema.TaggedStruct("ThinkingAppended", { text: Schema.String }),
  Schema.TaggedStruct("ToolStarted", {
    id: Schema.String,
    title: StepTitle,
    action: Schema.optionalKey(StepKind),
  }),
  Schema.TaggedStruct("ToolFinished", {
    id: Schema.String,
    failed: Schema.Boolean,
    title: Schema.optionalKey(StepTitle),
    edits: Schema.optionalKey(Schema.Array(EditedFile)),
  }),
  Schema.TaggedStruct("ImageStarted", { id: Schema.String }),
  Schema.TaggedStruct("ImageFinished", { id: Schema.String, state: ImageState }),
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
    ? [...parts.slice(0, -1), { _tag: tag, text: last.text + text }]
    : [...parts, { _tag: tag, text }];
};

const applyDraftChange = (
  parts: ReadonlyArray<MessagePart>,
  change: DraftChange,
): ReadonlyArray<MessagePart> => {
  switch (change._tag) {
    case "TextAppended":
      return append(parts, "Text", change.text);
    case "ThinkingStarted":
      return parts.at(-1)?._tag === "Thinking" ? append(parts, "Thinking", "\n\n") : parts;
    case "ThinkingAppended":
      return append(parts, "Thinking", change.text);
    case "ToolStarted":
      return [...parts, { ...change, _tag: "Tool", status: "running" }];
    case "ToolFinished": {
      const { failed, ...finished } = change;
      return parts.map((part) =>
        part._tag === "Tool" && part.id === change.id
          ? { ...part, ...finished, _tag: "Tool", status: failed ? "failed" : "done" }
          : part,
      );
    }
    case "ImageStarted":
      return [...parts, { _tag: "Image", id: change.id, state: { _tag: "Generating" } }];
    case "ImageFinished":
      return parts.map((part) =>
        part._tag === "Image" && part.id === change.id ? { ...part, state: change.state } : part,
      );
  }
};

export const applyDraftChanges = (draft: Draft, changes: ReadonlyArray<DraftChange>): Draft => ({
  ...draft,
  revision: draft.revision + 1,
  parts: changes.reduce(applyDraftChange, draft.parts),
});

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

export const ChatDetail = Schema.Struct({
  chat: Chat,
  messages: Schema.Array(ChatMessage),
  draft: Schema.NullOr(Draft),
  queue: ChatQueue,
  approvals: Schema.Array(Approval),
});
export type ChatDetail = typeof ChatDetail.Type;

export const ChatEvent = Schema.Union([
  Schema.TaggedStruct("Snapshot", { detail: ChatDetail }),
  Schema.TaggedStruct("TitleChanged", { title: Schema.String }),
  Schema.TaggedStruct("DraftStarted", { messages: Schema.Array(ChatMessage), draft: Draft }),
  Schema.TaggedStruct("DraftChanged", {
    id: Schema.String,
    revision: Schema.Number,
    changes: Schema.Array(DraftChange),
  }),
  Schema.TaggedStruct("MessageChanged", { message: ChatMessage }),
  Schema.TaggedStruct("QueueChanged", { queue: ChatQueue }),
  Schema.TaggedStruct("ApprovalsChanged", { approvals: Schema.Array(Approval) }),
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

export const ChatImageError = Schema.Union([ChatNotFound, SourceUnavailable, SourceError]);
export type ChatImageError = typeof ChatImageError.Type;

export class ChatBusy extends Schema.TaggedError<ChatBusy>()("ChatBusy", {
  chatId: ChatId,
}) {
  override get message() {
    return "The agent is still replying in this chat.";
  }
}

export class ModelUnavailable extends Schema.TaggedError<ModelUnavailable>()("ModelUnavailable", {
  provider: AgentProviderId,
}) {
  override get message() {
    return "This model isn't available here. Check Settings › Providers, or start a new chat.";
  }
}
