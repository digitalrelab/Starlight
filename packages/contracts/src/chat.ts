import { Schema } from "effect";
import { AgentActionKind, Approval } from "./access.ts";
import { AgentProviderId, ModelId } from "./agent.ts";
import { SourceError, SourceUnavailable } from "./errors.ts";
import { entryKey, EntryRef, FileId, ProjectId } from "./ids.ts";
import { RepositoryId } from "./repository.ts";

export const ChatId = Schema.String.pipe(Schema.brand("ChatId"));
export type ChatId = typeof ChatId.Type;

export const Chat = Schema.Struct({
  id: ChatId,
  projectId: Schema.NullOr(ProjectId),
  provider: AgentProviderId,
  model: Schema.NullOr(ModelId),
  effort: Schema.NullOr(Schema.String),
  title: Schema.String,
  createdAt: Schema.Number,
  updatedAt: Schema.Number,
});
export type Chat = typeof Chat.Type;

export const SettledChatStatus = Schema.Literals(["idle", "unread", "failed"]);
export type SettledChatStatus = typeof SettledChatStatus.Type;

export const ChatStatus = Schema.Literals(["waiting", "replying", ...SettledChatStatus.literals]);
export type ChatStatus = typeof ChatStatus.Type;

export const ChatSummary = Schema.Struct({
  ...Chat.fields,
  status: ChatStatus,
  favorite: Schema.Boolean,
});
export type ChatSummary = typeof ChatSummary.Type;

export const ImageState = Schema.Union([
  Schema.TaggedStruct("Generating", {}),
  Schema.TaggedStruct("Ready", { file: FileId }),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type ImageState = typeof ImageState.Type;

export const MessagePart = Schema.Union([
  Schema.TaggedStruct("Text", { text: Schema.String }),
  Schema.TaggedStruct("Thinking", { text: Schema.String }),
  Schema.TaggedStruct("Tool", {
    id: Schema.String,
    title: Schema.String,
    action: Schema.optionalKey(AgentActionKind),
    status: Schema.Literals(["running", "done", "failed"]),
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
});
export type Draft = typeof Draft.Type;

export const DraftChange = Schema.Union([
  Schema.TaggedStruct("TextAppended", { text: Schema.String }),
  Schema.TaggedStruct("ThinkingStarted", {}),
  Schema.TaggedStruct("ThinkingAppended", { text: Schema.String }),
  Schema.TaggedStruct("ToolStarted", {
    id: Schema.String,
    title: Schema.String,
    action: Schema.optionalKey(AgentActionKind),
  }),
  Schema.TaggedStruct("ToolFinished", { id: Schema.String, failed: Schema.Boolean }),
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
    case "ToolFinished":
      return parts.map((part) =>
        part._tag === "Tool" && part.id === change.id
          ? { ...part, status: change.failed ? "failed" : "done" }
          : part,
      );
    case "ImageStarted":
      return [...parts, { _tag: "Image", id: change.id, state: { _tag: "Generating" } }];
    case "ImageFinished":
      return parts.map((part) =>
        part._tag === "Image" && part.id === change.id ? { ...part, state: change.state } : part,
      );
  }
};

export const applyDraftChanges = (draft: Draft, changes: ReadonlyArray<DraftChange>): Draft => ({
  id: draft.id,
  revision: draft.revision + 1,
  parts: changes.reduce(applyDraftChange, draft.parts),
});

export const ChatRepository = Schema.Struct({ id: RepositoryId, folder: EntryRef });
export type ChatRepository = typeof ChatRepository.Type;

export const chatRepositoryKey = ({ id, folder }: ChatRepository) => `${id} ${entryKey(folder)}`;

export const ChatDetail = Schema.Struct({
  chat: Chat,
  repositories: Schema.Array(ChatRepository),
  messages: Schema.Array(ChatMessage),
  draft: Schema.NullOr(Draft),
  approvals: Schema.Array(Approval),
});
export type ChatDetail = typeof ChatDetail.Type;

export const ChatEvent = Schema.Union([
  Schema.TaggedStruct("Snapshot", { detail: ChatDetail }),
  Schema.TaggedStruct("DraftStarted", { draft: Draft }),
  Schema.TaggedStruct("DraftChanged", {
    id: Schema.String,
    revision: Schema.Number,
    changes: Schema.Array(DraftChange),
  }),
  Schema.TaggedStruct("MessageChanged", { message: ChatMessage }),
  Schema.TaggedStruct("RepositoriesChanged", { repositories: Schema.Array(ChatRepository) }),
  Schema.TaggedStruct("ApprovalsChanged", { approvals: Schema.Array(Approval) }),
]);
export type ChatEvent = typeof ChatEvent.Type;

export class ChatNotFound extends Schema.TaggedError<ChatNotFound>()("ChatNotFound", {
  chatId: ChatId,
}) {
  override get message() {
    return `Chat not found: ${this.chatId}`;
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
