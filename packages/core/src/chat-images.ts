import {
  type ChatFileError,
  type ChatId,
  ChatImagesUnsaved,
  type ChatPromptError,
  type DirectoryError,
  type EntryRef,
  FileId,
  MAX_AGENT_IMAGE_BYTES,
  type PromptImage,
  type StoredImage,
  UnsupportedChatImage,
} from "@starlight/contracts";
import { Context, Effect, Layer } from "effect";
import { addFile } from "./add-file.ts";
import { toAgentImage } from "./agent-image.ts";
import { ChatFiles, type NewChatFile } from "./chat-files.ts";
import { chatImageTypeOf } from "./chat-image-type.ts";
import { type AgentContent, AuditLog, type ChatFileFailed, CurrentActor, type SourceEntry } from "./ports.ts";
import { type LocatedDirectory, Projects } from "./projects.ts";

const UNREADABLE = "[Starlight couldn't read this image.]";
const TOO_LARGE = "[This image is too large to view.]";

const extensionOf = ({ name }: SourceEntry) => name.slice(name.lastIndexOf("."));

const typeOf = (content: Uint8Array) =>
  Effect.mapError(Effect.fromNullishOr(chatImageTypeOf(content)), () => new UnsupportedChatImage());

const toNewImage = (content: Uint8Array) =>
  Effect.map(typeOf(content), (type): NewChatFile => ({ id: FileId.generate(), type, content }));

const toNewImages = ({ content, preview }: PromptImage) =>
  Effect.gen(function* () {
    const image = yield* toNewImage(content);
    return preview ? ([image, yield* toNewImage(preview)] as const) : ([image] as const);
  });

export class ChatImages extends Context.Service<
  ChatImages,
  {
    readonly add: (
      chatId: ChatId,
      content: Uint8Array,
    ) => Effect.Effect<FileId, UnsupportedChatImage | ChatFileFailed>;
    readonly addFromUser: (
      chatId: ChatId,
      images: ReadonlyArray<PromptImage>,
    ) => Effect.Effect<ReadonlyArray<StoredImage>, ChatPromptError>;
    readonly readForAgent: (chatId: ChatId, image: FileId) => Effect.Effect<AgentContent>;
    readonly saveAll: (
      chatId: ChatId,
      images: ReadonlyArray<FileId>,
      destination: LocatedDirectory,
    ) => Effect.Effect<ReadonlyArray<EntryRef>, ChatFileError, CurrentActor>;
    readonly saveTo: (
      chatId: ChatId,
      image: FileId,
      directory: EntryRef,
    ) => Effect.Effect<EntryRef, ChatFileError | DirectoryError, CurrentActor>;
  }
>()("@starlight/core/ChatImages") {
  static readonly layer = Layer.effect(ChatImages)(
    Effect.gen(function* () {
      const files = yield* ChatFiles;
      const projects = yield* Projects;
      const audit = yield* AuditLog;

      const read = Effect.fnUntraced(function* (chatId: ChatId, image: FileId) {
        const opened = yield* files.open(chatId, image);
        return { chat: opened.chat, image, entry: opened.entry, content: yield* opened.read };
      });

      const save = Effect.fnUntraced(function* (
        { chat, image, entry, content }: Effect.Success<ReturnType<typeof read>>,
        destination: LocatedDirectory,
      ) {
        const saved = yield* addFile(destination, `Image${extensionOf(entry)}`, content);
        yield* audit.record({
          actor: yield* CurrentActor,
          action: "SaveChatImage",
          target: JSON.stringify({ chatId: chat.id, image, saved }),
        });
        return saved;
      });

      return ChatImages.of({
        add: Effect.fn("ChatImages.add")((chatId, content) =>
          Effect.flatMap(toNewImage(content), (image) => Effect.as(files.add(chatId, [image]), image.id)),
        ),
        addFromUser: Effect.fn("ChatImages.addFromUser")(function* (chatId, prompted) {
          const added = yield* Effect.forEach(prompted, toNewImages);
          yield* files.add(chatId, added.flat()).pipe(
            Effect.tapError(({ cause }) => Effect.logError("A message's images could not be saved", cause)),
            Effect.mapError(() => new ChatImagesUnsaved()),
          );
          return added.map(([image, preview]): StoredImage => ({
            file: image.id,
            ...(preview && { preview: preview.id }),
          }));
        }),
        readForAgent: Effect.fn("ChatImages.readForAgent")((chatId, image) =>
          Effect.gen(function* () {
            const { entry, read } = yield* files.open(chatId, image);
            if (entry.size > MAX_AGENT_IMAGE_BYTES) return { _tag: "Text", text: TOO_LARGE } as const;
            const content = yield* read;
            return toAgentImage(yield* typeOf(content), content);
          }).pipe(
            Effect.tapError((error) => Effect.logError("An image could not be read for the agent", error)),
            Effect.orElseSucceed((): AgentContent => ({ _tag: "Text", text: UNREADABLE })),
          ),
        ),
        saveAll: Effect.fn("ChatImages.saveAll")(function* (chatId, images, destination) {
          const opened = yield* Effect.forEach(images, (image) => read(chatId, image));
          return yield* Effect.forEach(opened, (image) => save(image, destination));
        }),
        saveTo: Effect.fn("ChatImages.saveTo")(function* (chatId, image, requested) {
          const opened = yield* read(chatId, image);
          return yield* save(opened, yield* projects.locateDirectory(opened.chat.projectId, requested));
        }),
      });
    }),
  );
}
