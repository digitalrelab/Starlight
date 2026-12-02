import {
  type ChatFileError,
  type ChatId,
  entryKey,
  type EntryRef,
  type EntryTarget,
  entryTargetOf,
  imageAt,
  type ImportError,
  imagesIn,
  labelImageReferences,
  mediaKindOf,
  type MessagePart,
  type ProjectId,
  replaceImageReferences,
  type SourceId,
} from "@starlight/contracts";
import { embedsIn, markdownEmbed, markdownLink } from "@starlight/markdown-syntax";
import { Context, Effect, Equal, Layer, Option } from "effect";
import { ChatFiles } from "./chat-files.ts";
import { Entries } from "./entries.ts";
import { ChatStore, type CurrentActor } from "./ports.ts";
import { Projects } from "./projects.ts";
import { References } from "./references.ts";
import { findPathIn, relocateLinks, urlFrom } from "./relocate-links.ts";

const isImage = (part: MessagePart) => part._tag === "Image" && part.state._tag === "Ready";

export class MessageExports extends Context.Service<
  MessageExports,
  {
    readonly exportTo: (
      chatId: ChatId,
      messageId: string,
      projectId: ProjectId,
      directory: EntryRef,
    ) => Effect.Effect<string | null, ChatFileError | ImportError, CurrentActor>;
  }
>()("@starlight/core/MessageExports") {
  static readonly layer = Layer.effect(MessageExports)(
    Effect.gen(function* () {
      const chats = yield* ChatStore;
      const chatFiles = yield* ChatFiles;
      const entries = yield* Entries;
      const projects = yield* Projects;
      const references = yield* References;

      const findMedia = (projectId: ProjectId, target: EntryTarget, source: SourceId) =>
        (target._tag === "Entry"
          ? Effect.succeed(target.ref)
          : references.resolve({ _tag: "Project", id: projectId }, target.path)
        ).pipe(
          Effect.flatMap(references.locate),
          Effect.map(({ entry, location }) =>
            location && entry.ref.source === source && entry.kind === "file" && mediaKindOf(entry.name)
              ? Option.some(entry.ref)
              : Option.none(),
          ),
          Effect.orElseSucceed(() => Option.none<EntryRef>()),
        );

      return MessageExports.of({
        exportTo: Effect.fn("MessageExports.exportTo")(function* (chatId, messageId, projectId, directory) {
          const stored = yield* chats.find(chatId);
          const message = (yield* chats.messages(chatId)).find(({ id }) => id === messageId);
          if (Option.isNone(stored) || !message) return null;
          const { chat } = stored.value;
          const { role, parts } = message;
          const shownIn = chat.workingProjectId ?? chat.projectId;
          const findLinked = findPathIn(projects, projectId === shownIn ? shownIn : chat.projectId);
          const destination = yield* projects.locateDirectory(projectId, directory);
          const saved = yield* chatFiles.saveAll(
            chatId,
            imagesIn(parts).map(({ file }) => ({ file, name: "Image" })),
            destination,
          );
          const imageUrls = saved.map((image) => urlFrom(destination, image));
          const imported = new Map<string, EntryRef>();

          const importMedia = Effect.fnUntraced(function* (media: EntryRef) {
            const key = entryKey(media);
            const ref =
              imported.get(key) ??
              (yield* entries.importInto(projectId, destination, media, () => undefined));
            imported.set(key, ref);
            return ref;
          });

          const relocate = (text: string) => {
            const embeds =
              role === "assistant" ? embedsIn(text).flatMap((url) => entryTargetOf(url) ?? []) : [];
            return relocateLinks(
              text,
              destination,
              Effect.fnUntraced(function* (target) {
                const media = embeds.some((embed) => Equal.equals(embed, target))
                  ? yield* findMedia(shownIn, target, directory.source)
                  : Option.none();
                return Option.isSome(media)
                  ? Option.some(yield* importMedia(media.value))
                  : yield* findLinked(target);
              }),
            );
          };

          const linkImages = (text: string) =>
            role === "assistant"
              ? labelImageReferences(text)
              : replaceImageReferences(text, (position, label) => {
                  const url = imageAt(imageUrls, position);
                  return url === undefined ? label : markdownLink(label, url);
                });

          const imageEmbeds = imageUrls.map(markdownEmbed).values();
          const blocks = yield* Effect.forEach(parts, (part) => {
            if (part._tag === "Text") return Effect.map(relocate(part.text), linkImages);
            return Effect.succeed(isImage(part) ? (imageEmbeds.next().value ?? "") : "");
          });
          return blocks.filter((block) => block.trim() !== "").join("\n\n");
        }),
      });
    }),
  );
}
