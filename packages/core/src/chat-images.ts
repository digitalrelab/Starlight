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
  type PromptImage,
  type SourceError,
  type StoredImage,
  UnsupportedChatImage,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { toAgentImage } from "./agent-image.ts";
import { chatImageTypeOf } from "./chat-image-type.ts";
import {
  type AgentContent,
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

const UNREADABLE = "[The user added an image here, but Starlight couldn't read it.]";

const nameOf = (copy: number, extension: string) =>
  copy === 1 ? `Image${extension}` : `Image ${copy}${extension}`;

const extensionOf = ({ name }: SourceEntry) => name.slice(name.lastIndexOf("."));

interface NewImage {
  readonly id: FileId;
  readonly type: ChatImageType;
  readonly content: Uint8Array;
}

const typeOf = (content: Uint8Array) =>
  Effect.mapError(Effect.fromNullishOr(chatImageTypeOf(content)), () => new UnsupportedChatImage());

const toNewImage = (content: Uint8Array) =>
  Effect.map(typeOf(content), (type): NewImage => ({ id: FileId.generate(), type, content }));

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
    ) => Effect.Effect<FileId, UnsupportedChatImage | ChatImageFailed>;
    readonly addFromUser: (
      chatId: ChatId,
      images: ReadonlyArray<PromptImage>,
    ) => Effect.Effect<ReadonlyArray<StoredImage>, ChatPromptError>;
    readonly remove: (chatId: ChatId, images: ReadonlyArray<FileId>) => Effect.Effect<void>;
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
      const audit = yield* AuditLog;

      const open = Effect.fnUntraced(function* (chatId: ChatId, image: FileId) {
        const stored = yield* chats.find(chatId);
        if (Option.isNone(stored)) return yield* new ChatNotFound({ chatId });
        const ref = yield* images.locate(chatId, image);
        const driver = yield* projects.driverFor(ref.source);
        return { chat: stored.value.chat, ref, driver, entry: yield* driver.stat(ref.id) };
      });

      const remove = (chatId: ChatId, removed: ReadonlyArray<FileId>) =>
        Effect.forEach(
          removed,
          (image) =>
            Effect.flatMap(images.locate(chatId, image), images.remove).pipe(
              Effect.ignoreCause({ log: true }),
            ),
          { discard: true },
        );

      const save = (chatId: ChatId, added: ReadonlyArray<NewImage>) => {
        const ids = added.map(({ id }) => id);
        return Effect.forEach(added, ({ id, type, content }) => images.add(chatId, id, type, content)).pipe(
          Effect.as(ids),
          Effect.onError(() => remove(chatId, ids)),
          Effect.uninterruptible,
        );
      };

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
          Effect.flatMap(toNewImage(content), (image) => Effect.as(save(chatId, [image]), image.id)),
        ),
        addFromUser: Effect.fn("ChatImages.addFromUser")(function* (chatId, prompted) {
          const added = yield* Effect.forEach(prompted, toNewImages);
          yield* save(chatId, added.flat()).pipe(
            Effect.tapError(({ cause }) => Effect.logError("A message's images could not be saved", cause)),
            Effect.mapError(() => new ChatImagesUnsaved()),
          );
          return added.map(([image, preview]): StoredImage => ({
            file: image.id,
            ...(preview && { preview: preview.id }),
          }));
        }),
        remove: Effect.fn("ChatImages.remove")(remove),
        readForAgent: Effect.fn("ChatImages.readForAgent")((chatId, image) =>
          Effect.gen(function* () {
            const { ref, driver, entry } = yield* open(chatId, image);
            const content = yield* driver.read(ref.id, entry.size);
            return toAgentImage(yield* typeOf(content), content);
          }).pipe(
            Effect.tapError((error) => Effect.logError("An image could not be read for the agent", error)),
            Effect.orElseSucceed((): AgentContent => ({ _tag: "Text", text: UNREADABLE })),
          ),
        ),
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
