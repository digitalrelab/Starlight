import {
  type ChatId,
  type ChatImageError,
  ChatImagesUnsaved,
  type ChatImageType,
  ChatNotFound,
  type ChatPromptError,
  type DirectoryError,
  type EntryRef,
  FileId,
  type FileSource,
  type SourceError,
  UnsupportedChatImage,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { imageForAgent } from "./agent-image.ts";
import { chatImageTypeOf } from "./chat-image-type.ts";
import {
  type AgentContent,
  AuditLog,
  ChatImageFailed,
  ChatImageStore,
  ChatStore,
  CurrentActor,
  FileTokens,
  Renditions,
  type SourceEntry,
  versionOf,
} from "./ports.ts";
import { type LocatedDirectory, Projects } from "./projects.ts";

const UNREADABLE = "[The user added an image here, but Starlight couldn't read it.]";

const nameOf = (copy: number, extension: string) =>
  copy === 1 ? `Image${extension}` : `Image ${copy}${extension}`;

const extensionOf = ({ name }: SourceEntry) => name.slice(name.lastIndexOf("."));

export class ChatImages extends Context.Service<
  ChatImages,
  {
    readonly add: (chatId: ChatId, content: Uint8Array) => Effect.Effect<FileId, ChatImageFailed>;
    readonly addFromUser: (
      chatId: ChatId,
      contents: ReadonlyArray<Uint8Array>,
    ) => Effect.Effect<ReadonlyArray<FileId>, ChatPromptError>;
    readonly readForAgent: (chatId: ChatId, image: FileId) => Effect.Effect<AgentContent>;
    readonly source: (chatId: ChatId, image: FileId) => Effect.Effect<FileSource, ChatImageError>;
    readonly saveTo: (
      chatId: ChatId,
      image: FileId,
      directory: EntryRef,
    ) => Effect.Effect<EntryRef, ChatImageError | DirectoryError, CurrentActor>;
  }
>()("@starlight/core/ChatImages") {
  static readonly layer = Layer.effect(ChatImages)(
    Effect.gen(function* () {
      const images = yield* ChatImageStore;
      const chats = yield* ChatStore;
      const projects = yield* Projects;
      const tokens = yield* FileTokens;
      const renditions = yield* Renditions;
      const audit = yield* AuditLog;

      const open = Effect.fnUntraced(function* (chatId: ChatId, image: FileId) {
        const stored = yield* chats.find(chatId);
        if (Option.isNone(stored)) return yield* new ChatNotFound({ chatId });
        const ref = yield* images.locate(chatId, image);
        const driver = yield* projects.driverFor(ref.source);
        const entry = yield* driver.stat(ref.id);
        const token = tokens.issue(ref, { ...entry, fileId: image });
        return { chat: stored.value.chat, ref, driver, entry, token };
      });

      const save = Effect.fnUntraced(function* (chatId: ChatId, type: ChatImageType, content: Uint8Array) {
        const image = FileId.generate();
        yield* images.add(chatId, image, type, content);
        return image;
      });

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
        add: Effect.fn("ChatImages.add")(function* (chatId, content) {
          const type = chatImageTypeOf(content);
          if (!type) return yield* new ChatImageFailed({ cause: new UnsupportedChatImage() });
          return yield* save(chatId, type, content);
        }),
        addFromUser: Effect.fn("ChatImages.addFromUser")(function* (chatId, contents) {
          const typed = yield* Effect.forEach(contents, (content) => {
            const type = chatImageTypeOf(content);
            return type ? Effect.succeed({ type, content }) : Effect.fail(new UnsupportedChatImage());
          });
          return yield* Effect.forEach(typed, ({ type, content }) => save(chatId, type, content)).pipe(
            Effect.tapError(({ cause }) => Effect.logError("A message's images could not be saved", cause)),
            Effect.mapError(() => new ChatImagesUnsaved()),
          );
        }),
        readForAgent: Effect.fn("ChatImages.readForAgent")((chatId, image) =>
          Effect.gen(function* () {
            const { ref, driver, entry, token } = yield* open(chatId, image);
            return yield* imageForAgent({
              entry,
              read: (limit) => driver.read(ref.id, limit),
              rendition: (size) => renditions.read(token, size),
            });
          }).pipe(
            Effect.tapError((error) => Effect.logError("An image could not be read for the agent", error)),
            Effect.orElseSucceed((): AgentContent => ({ _tag: "Text", text: UNREADABLE })),
          ),
        ),
        source: Effect.fn("ChatImages.source")(function* (chatId, image) {
          const { driver, entry, token } = yield* open(chatId, image);
          return {
            token,
            version: versionOf(entry),
            dimensions: Option.getOrNull(yield* driver.extractors.dimensions.extract(entry)),
          };
        }),
        saveTo: Effect.fn("ChatImages.saveTo")(function* (chatId, image, requested) {
          const { chat, ref, driver, entry } = yield* open(chatId, image);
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
