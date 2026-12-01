import {
  type ChatId,
  ChatNotFound,
  type DirectoryError,
  type EntryRef,
  type PathNotFound,
  referenceUrl,
} from "@starlight/contracts";
import { markdownLink } from "@starlight/markdown-syntax";
import { Context, Effect, Layer, Option } from "effect";
import { addFile } from "./add-file.ts";
import { NotesFolders } from "./notes-folders.ts";
import { AuditLog, ChatStore, CurrentActor } from "./ports.ts";
import { Projects } from "./projects.ts";
import { relocateLinks } from "./relocate-links.ts";
import { encodeText } from "./text.ts";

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
      const notesFolders = yield* NotesFolders;
      const audit = yield* AuditLog;

      return ChatNotes.of({
        save: Effect.fn("ChatNotes.save")(function* (chatId, title, text) {
          const stored = yield* chats.find(chatId);
          if (Option.isNone(stored)) return yield* new ChatNotFound({ chatId });
          const { chat } = stored.value;
          const notes = yield* notesFolders.prepare(chat.projectId);
          const linked = yield* relocateLinks(text, notes, (target) =>
            target._tag === "Path"
              ? Effect.option(projects.resolvePath(chat.projectId, target.path))
              : Effect.succeedNone,
          );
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
