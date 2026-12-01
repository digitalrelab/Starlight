import {
  type ChatFileError,
  type ChatId,
  ChatNotFound,
  type FileId,
  type FileSource,
  type SourceError,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import {
  type ChatFileFailed,
  ChatFileStore,
  type ChatFileType,
  ChatStore,
  FileTokens,
  type SourceEntry,
  type StoredChat,
  versionOf,
} from "./ports.ts";
import { Projects } from "./projects.ts";

export interface NewChatFile {
  readonly id: FileId;
  readonly type: ChatFileType;
  readonly content: Uint8Array;
}

interface OpenedChatFile extends Pick<StoredChat, "chat"> {
  readonly entry: SourceEntry;
  readonly read: Effect.Effect<Uint8Array, SourceError>;
}

export class ChatFiles extends Context.Service<
  ChatFiles,
  {
    readonly add: (chatId: ChatId, files: ReadonlyArray<NewChatFile>) => Effect.Effect<void, ChatFileFailed>;
    readonly remove: (chatId: ChatId, files: ReadonlyArray<FileId>) => Effect.Effect<void>;
    readonly open: (chatId: ChatId, file: FileId) => Effect.Effect<OpenedChatFile, ChatFileError>;
    readonly source: (chatId: ChatId, file: FileId) => Effect.Effect<FileSource, ChatFileError>;
  }
>()("@starlight/core/ChatFiles") {
  static readonly layer = Layer.effect(ChatFiles)(
    Effect.gen(function* () {
      const store = yield* ChatFileStore;
      const chats = yield* ChatStore;
      const projects = yield* Projects;
      const tokens = yield* FileTokens;

      const locate = Effect.fnUntraced(function* (chatId: ChatId, file: FileId) {
        const stored = yield* chats.find(chatId);
        if (Option.isNone(stored)) return yield* new ChatNotFound({ chatId });
        const ref = yield* store.locate(chatId, file);
        const driver = yield* projects.driverFor(ref.source);
        return { chat: stored.value.chat, ref, driver, entry: yield* driver.stat(ref.id) };
      });

      const remove = (chatId: ChatId, files: ReadonlyArray<FileId>) =>
        Effect.forEach(
          files,
          (file) =>
            Effect.flatMap(store.locate(chatId, file), store.remove).pipe(Effect.ignoreCause({ log: true })),
          { discard: true },
        );

      return ChatFiles.of({
        add: Effect.fn("ChatFiles.add")((chatId, files) =>
          Effect.forEach(files, ({ id, type, content }) => store.add(chatId, id, type, content), {
            discard: true,
          }).pipe(
            Effect.onError(() =>
              remove(
                chatId,
                files.map(({ id }) => id),
              ),
            ),
            Effect.uninterruptible,
          ),
        ),
        remove: Effect.fn("ChatFiles.remove")(remove),
        open: Effect.fn("ChatFiles.open")(function* (chatId, file) {
          const { chat, ref, driver, entry } = yield* locate(chatId, file);
          return { chat, entry, read: driver.read(ref.id, entry.size) };
        }),
        source: Effect.fn("ChatFiles.source")(function* (chatId, file) {
          const { ref, driver, entry } = yield* locate(chatId, file);
          return {
            fileId: file,
            token: tokens.issue(ref, { ...entry, fileId: file }),
            version: versionOf(entry),
            dimensions: Option.getOrNull(yield* driver.extractors.dimensions.extract(entry)),
          };
        }),
      });
    }),
  );
}
