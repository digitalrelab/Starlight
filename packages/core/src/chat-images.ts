import {
  type ChatId,
  type ChatFileError,
  ChatImagesUnsaved,
  type ChatPromptError,
  type DirectoryError,
  type EntryRef,
  FileId,
  type PromptImage,
  type SourceError,
  type StoredImage,
  UnsupportedChatImage,
} from "@starlight/contracts";
import { Context, Effect, Layer } from "effect";
import { toAgentImage } from "./agent-image.ts";
import { ChatFiles, type NewChatFile } from "./chat-files.ts";
import { chatImageTypeOf } from "./chat-image-type.ts";
import { type AgentContent, AuditLog, type ChatFileFailed, CurrentActor, type SourceEntry } from "./ports.ts";
import { type LocatedDirectory, Projects } from "./projects.ts";

const UNREADABLE = "[The user added an image here, but Starlight couldn't read it.]";

const nameOf = (copy: number, extension: string) =>
  copy === 1 ? `Image${extension}` : `Image ${copy}${extension}`;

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
    readonly remove: (chatId: ChatId, images: ReadonlyArray<FileId>) => Effect.Effect<void>;
    readonly readForAgent: (chatId: ChatId, image: FileId) => Effect.Effect<AgentContent>;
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

      const addCopy = (
        destination: LocatedDirectory,
        extension: string,
        content: Uint8Array,
        copy = 1,
      ): Effect.Effect<SourceEntry, SourceError> =>
        destination.driver
          .writeNew(destination.directory.id, nameOf(copy, extension), content)
          .pipe(
            Effect.catchTag("SourceError", (error) =>
              error.reason === "AlreadyExists"
                ? addCopy(destination, extension, content, copy + 1)
                : Effect.fail(error),
            ),
          );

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
        remove: files.remove,
        readForAgent: Effect.fn("ChatImages.readForAgent")((chatId, image) =>
          Effect.gen(function* () {
            const { ref, driver, entry } = yield* files.open(chatId, image);
            const content = yield* driver.read(ref.id, entry.size);
            return toAgentImage(yield* typeOf(content), content);
          }).pipe(
            Effect.tapError((error) => Effect.logError("An image could not be read for the agent", error)),
            Effect.orElseSucceed((): AgentContent => ({ _tag: "Text", text: UNREADABLE })),
          ),
        ),
        saveTo: Effect.fn("ChatImages.saveTo")(function* (chatId, image, requested) {
          const { chat, ref, driver, entry } = yield* files.open(chatId, image);
          const destination = yield* projects.locateDirectory(chat.projectId, requested);
          const content = yield* driver.read(ref.id, entry.size);
          const added = yield* addCopy(destination, extensionOf(entry), content);
          const saved = { source: destination.directory.source, id: added.id };
          yield* audit.record({
            actor: yield* CurrentActor,
            action: "SaveChatImage",
            target: JSON.stringify({ chatId, image, saved }),
          });
          return saved;
        }),
      });
    }),
  );
}
