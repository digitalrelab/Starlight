import {
  type ChatId,
  ChatNotFound,
  type DirectoryError,
  type EntryRef,
  linkTargetOf,
  PathNotFound,
  type ProjectId,
  referenceUrl,
  relativeUrlOf,
} from "@starlight/contracts";
import { destinationsIn, markdownLink, replaceDestinations } from "@starlight/markdown-syntax";
import { Context, Effect, Layer, Option } from "effect";
import { addFile } from "./add-file.ts";
import { AuditLog, ChatStore, CurrentActor } from "./ports.ts";
import { type LocatedDirectory, Projects } from "./projects.ts";
import { encodeText } from "./text.ts";

const FOLDER = "Notes";
const UNTITLED = "Note";
const SEPARATORS = /[\s/\\:\p{Cc}]+/gu;
const EDGES = /^[\s.]+|[\s.,;]+$/g;
const SHORTENED = /^(?:.{1,48}(?=\s|$)|.{0,48})/u;

const trimmed = (name: string) => name.replace(EDGES, "");

const nameOf = (title: string) => {
  const [shortened = ""] = SHORTENED.exec(trimmed(title.replace(SEPARATORS, " "))) ?? [];
  return trimmed(shortened);
};

export class ChatNotes extends Context.Service<
  ChatNotes,
  {
    readonly save: (
      chatId: ChatId,
      title: string,
      text: string,
    ) => Effect.Effect<EntryRef, ChatNotFound | PathNotFound | DirectoryError, CurrentActor>;
  }
>()("@starlight/core/ChatNotes") {
  static readonly layer = Layer.effect(ChatNotes)(
    Effect.gen(function* () {
      const chats = yield* ChatStore;
      const projects = yield* Projects;
      const audit = yield* AuditLog;

      const locateNotes = Effect.fnUntraced(function* (projectId: ProjectId) {
        const [mount] = (yield* projects.get(projectId)).mounts;
        if (!mount) return yield* new PathNotFound({ path: FOLDER });
        const { driver, directory } = yield* projects.locateDirectory(projectId, mount.root);
        const notes = { source: directory.source, id: driver.resolve(directory.id, FOLDER) };
        const actor = yield* CurrentActor;
        yield* driver.create(directory.id, FOLDER, "directory").pipe(
          Effect.andThen(audit.record({ actor, action: "CreateDirectory", target: JSON.stringify(notes) })),
          Effect.catchTag("SourceError", (error) =>
            error.reason === "AlreadyExists" ? Effect.void : Effect.fail(error),
          ),
        );
        return yield* projects.locateDirectory(projectId, notes);
      });

      const withLinksFrom = Effect.fnUntraced(function* (
        projectId: ProjectId,
        { driver, directory }: LocatedDirectory,
        text: string,
      ) {
        const replacements = yield* Effect.forEach(destinationsIn(text), (destination) => {
          const link = linkTargetOf(destination.url);
          if (link?._tag !== "Path") return Effect.succeedNone;
          return projects.resolvePath(projectId, link.path).pipe(
            Effect.map((ref) => ({
              ...destination,
              url:
                ref.source === directory.source
                  ? relativeUrlOf(driver.relative(directory.id, ref.id))
                  : referenceUrl({ _tag: "Entry", ref }),
            })),
            Effect.option,
          );
        });
        return replaceDestinations(text, replacements.flatMap(Option.toArray));
      });

      return ChatNotes.of({
        save: Effect.fn("ChatNotes.save")(function* (chatId, title, text) {
          const stored = yield* chats.find(chatId);
          if (Option.isNone(stored)) return yield* new ChatNotFound({ chatId });
          const { chat } = stored.value;
          const notes = yield* locateNotes(chat.projectId);
          const linked = yield* withLinksFrom(chat.projectId, notes, text);
          const origin = markdownLink(chat.title, referenceUrl({ _tag: "Chat", id: chatId }));
          const content = yield* encodeText(`${linked}\n\n---\n\nFrom ${origin}\n`);
          const name = nameOf(title) || nameOf(chat.title) || UNTITLED;
          const saved = yield* addFile(notes, `${name}.md`, content);
          yield* audit.record({
            actor: yield* CurrentActor,
            action: "SaveChatNote",
            target: JSON.stringify({ chatId, saved }),
          });
          return saved;
        }),
      });
    }),
  );
}
