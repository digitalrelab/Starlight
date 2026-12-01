import {
  type ChatFileError,
  type ChatId,
  entryKey,
  type EntryRef,
  type ImportError,
  imagesIn,
  labelImageReferences,
  type LinkTarget,
  mediaTypeOf,
  type MessagePart,
  type ProjectId,
  replaceImageReferences,
  type SourceId,
} from "@starlight/contracts";
import { embedsIn, markdownEmbed, markdownLink } from "@starlight/markdown-syntax";
import { Context, Effect, Layer, Option } from "effect";
import { ChatImages } from "./chat-images.ts";
import { Entries } from "./entries.ts";
import { ChatStore, type CurrentActor } from "./ports.ts";
import { Projects } from "./projects.ts";
import { References } from "./references.ts";
import { relocateLinks, urlFrom } from "./relocate-links.ts";

const MEDIA = /^(?:image|video|audio)\//;

const isImage = (part: MessagePart) => part._tag === "Image" && part.state._tag === "Ready";

const isMedia = (name: string) => MEDIA.test(mediaTypeOf(name) ?? "");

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
      const chatImages = yield* ChatImages;
      const entries = yield* Entries;
      const projects = yield* Projects;
      const references = yield* References;

      const findMedia = (
        projectId: ProjectId,
        target: Exclude<LinkTarget, { readonly _tag: "Chat" }>,
        source: SourceId,
      ) =>
        (target._tag === "Entry"
          ? Effect.succeed(target.ref)
          : references.resolve({ _tag: "Project", id: projectId }, target.path)
        ).pipe(
          Effect.flatMap(references.locate),
          Effect.map(({ entry, location }) =>
            location && entry.ref.source === source && entry.kind === "file" && isMedia(entry.name)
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
          const linkedFrom = projectId === shownIn ? shownIn : chat.projectId;
          const destination = yield* projects.locateDirectory(projectId, directory);
          const saved = yield* chatImages.saveAll(
            chatId,
            imagesIn(parts).map(({ file }) => file),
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
            const embeds = new Set(role === "assistant" ? embedsIn(text) : []);
            return relocateLinks(
              text,
              destination,
              Effect.fnUntraced(function* (target, url) {
                if (target._tag === "Chat") return Option.none();
                const media = embeds.has(url)
                  ? yield* findMedia(shownIn, target, directory.source)
                  : Option.none();
                if (Option.isSome(media)) return Option.some(yield* importMedia(media.value));
                return target._tag === "Path"
                  ? yield* Effect.option(projects.resolvePath(linkedFrom, target.path))
                  : Option.none();
              }),
            );
          };

          const linkImages = (text: string) =>
            role === "assistant"
              ? labelImageReferences(text)
              : replaceImageReferences(text, (position, label) => {
                  const url = imageUrls[Number(position) - 1];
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
