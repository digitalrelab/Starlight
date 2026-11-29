import {
  type ChatId,
  type ChatImageError,
  ChatNotFound,
  type DirectoryError,
  type EntryRef,
  FileId,
  type FileSource,
  OutsideProject,
  type SourceError,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import {
  AuditLog,
  type ChatImageFailed,
  ChatImageStore,
  ChatStore,
  CurrentActor,
  FileTokens,
  type SourceEntry,
  versionOf,
} from "./ports.ts";
import { type LocatedDirectory, Projects } from "./projects.ts";

const nameOf = (copy: number) => (copy === 1 ? "Image.png" : `Image ${copy}.png`);

export class ChatImages extends Context.Service<
  ChatImages,
  {
    readonly add: (chat: ChatId, content: Uint8Array) => Effect.Effect<FileId, ChatImageFailed>;
    readonly remove: (chat: ChatId) => Effect.Effect<void, ChatImageFailed>;
    readonly source: (chat: ChatId, image: FileId) => Effect.Effect<FileSource, ChatImageError>;
    readonly saveTo: (
      chat: ChatId,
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
      const audit = yield* AuditLog;

      const open = Effect.fnUntraced(function* (chatId: ChatId, image: FileId) {
        const stored = yield* chats.find(chatId);
        if (Option.isNone(stored)) return yield* new ChatNotFound({ chatId });
        const ref = images.locate(chatId, image);
        const driver = yield* projects.driverFor(ref.source);
        return { chat: stored.value.chat, ref, driver, entry: yield* driver.stat(ref.id) };
      });

      const addCopy = (
        destination: LocatedDirectory,
        content: Uint8Array,
        copy = 1,
      ): Effect.Effect<SourceEntry, SourceError> =>
        destination.driver
          .add(destination.directory.id, nameOf(copy), content)
          .pipe(
            Effect.catchTag("SourceError", (error) =>
              error.reason === "AlreadyExists" ? addCopy(destination, content, copy + 1) : Effect.fail(error),
            ),
          );

      return ChatImages.of({
        add: Effect.fn("ChatImages.add")(function* (chat, content) {
          const image = FileId.generate();
          yield* images.add(chat, image, content);
          return image;
        }),
        remove: images.remove,
        source: Effect.fn("ChatImages.source")(function* (chatId, image) {
          const { ref, driver, entry } = yield* open(chatId, image);
          return {
            token: tokens.issue(ref, { ...entry, fileId: image }),
            version: versionOf(entry),
            dimensions: Option.getOrNull(yield* driver.extractors.dimensions.extract(entry)),
          };
        }),
        saveTo: Effect.fn("ChatImages.saveTo")(function* (chatId, image, requested) {
          const { chat, ref, driver, entry } = yield* open(chatId, image);
          if (chat.projectId === null) return yield* new OutsideProject({ entry: requested });
          const destination = yield* projects.locateDirectory(chat.projectId, requested);
          const content = yield* driver.read(ref.id, entry.size);
          const added = yield* addCopy(destination, content);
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
