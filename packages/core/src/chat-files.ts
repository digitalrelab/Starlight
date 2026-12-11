import {
  type ChatFileError,
  type ChatId,
  ChatNotFound,
  type DirectoryError,
  type EntryRef,
  type FileId,
  type FileSource,
  fileNameOf,
  PAGE_HEAD,
  type SourceError,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { addFile } from "./add-file.ts";
import {
  AuditLog,
  type ChatFileFailed,
  ChatFileStore,
  type ChatFileType,
  ChatStore,
  CurrentActor,
  FileTokens,
  type SourceEntry,
  type StoredChat,
  versionOf,
} from "./ports.ts";
import { type LocatedDirectory, Projects } from "./projects.ts";
import { encodeText, joined } from "./text.ts";

const UNTITLED = "Untitled";
const PAGE_EXTENSION = ".html";

const extensionOf = ({ name }: SourceEntry) => name.slice(name.lastIndexOf("."));

const escapeText = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

const standalonePage = (title: string, content: Uint8Array) =>
  Effect.map(encodeText(`${PAGE_HEAD}<title>${escapeText(title)}</title>`), (head) => joined(head, content));

export interface NewChatFile {
  readonly id: FileId;
  readonly type: ChatFileType;
  readonly content: Uint8Array;
}

export interface NamedChatFile {
  readonly file: FileId;
  readonly name: string;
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
    readonly locate: (chatId: ChatId, file: FileId) => Effect.Effect<EntryRef, ChatFileError>;
    readonly saveAll: (
      chatId: ChatId,
      files: ReadonlyArray<NamedChatFile>,
      destination: LocatedDirectory,
    ) => Effect.Effect<ReadonlyArray<EntryRef>, ChatFileError, CurrentActor>;
    readonly saveTo: (
      chatId: ChatId,
      file: NamedChatFile,
      directory: EntryRef,
    ) => Effect.Effect<EntryRef, ChatFileError | DirectoryError, CurrentActor>;
  }
>()("@starlight/core/ChatFiles") {
  static readonly layer = Layer.effect(ChatFiles)(
    Effect.gen(function* () {
      const store = yield* ChatFileStore;
      const chats = yield* ChatStore;
      const projects = yield* Projects;
      const tokens = yield* FileTokens;
      const audit = yield* AuditLog;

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

      const open = Effect.fnUntraced(function* (chatId: ChatId, file: FileId) {
        const { chat, ref, driver, entry } = yield* locate(chatId, file);
        return { chat, entry, read: driver.read(ref.id, entry.size) };
      });

      const load = Effect.fnUntraced(function* (chatId: ChatId, { file, name }: NamedChatFile) {
        const { chat, entry, read } = yield* open(chatId, file);
        return { chat, file, name, entry, content: yield* read };
      });

      const save = Effect.fnUntraced(function* (
        { chat, file, name, entry, content }: Effect.Success<ReturnType<typeof load>>,
        destination: LocatedDirectory,
      ) {
        const title = fileNameOf(name) || UNTITLED;
        const extension = extensionOf(entry);
        const saved = yield* addFile(
          destination,
          `${title}${extension}`,
          extension === PAGE_EXTENSION ? yield* standalonePage(name, content) : content,
        );
        yield* audit.record({
          actor: yield* CurrentActor,
          action: "SaveChatFile",
          target: JSON.stringify({ chatId: chat.id, file, saved }),
        });
        return saved;
      });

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
        open: Effect.fn("ChatFiles.open")(open),
        source: Effect.fn("ChatFiles.source")(function* (chatId, file) {
          const { ref, driver, entry } = yield* locate(chatId, file);
          return {
            fileId: file,
            token: tokens.issue(ref, { ...entry, fileId: file }),
            version: versionOf(entry),
            dimensions: Option.getOrNull(yield* driver.extractors.dimensions.extract(entry)),
          };
        }),
        locate: Effect.fn("ChatFiles.locate")(function* (chatId, file) {
          return (yield* locate(chatId, file)).ref;
        }),
        saveAll: Effect.fn("ChatFiles.saveAll")(function* (chatId, files, destination) {
          const loaded = yield* Effect.forEach(files, (file) => load(chatId, file));
          return yield* Effect.forEach(loaded, (file) => save(file, destination));
        }),
        saveTo: Effect.fn("ChatFiles.saveTo")(function* (chatId, file, requested) {
          const loaded = yield* load(chatId, file);
          return yield* save(loaded, yield* projects.locateDirectory(loaded.chat.projectId, requested));
        }),
      });
    }),
  );
}
