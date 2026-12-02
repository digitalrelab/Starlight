import {
  ChatNotFound,
  type DirectoryError,
  type EntryRef,
  type FileError,
  type LinkBase,
  type NoteOrigin,
  type Reference,
  referenceUrl,
} from "@starlight/contracts";
import { markdownLink } from "@starlight/markdown-syntax";
import { Context, Effect, Layer, Option } from "effect";
import { addFile } from "./add-file.ts";
import { fileNameOf } from "./file-name.ts";
import { NotesFolders } from "./notes-folders.ts";
import { AuditLog, ChatStore, CurrentActor } from "./ports.ts";
import { Projects } from "./projects.ts";
import { References } from "./references.ts";
import { relocateLinks } from "./relocate-links.ts";
import { encodeText } from "./text.ts";

const UNTITLED = "Note";

export class Notes extends Context.Service<
  Notes,
  {
    readonly save: (
      origin: NoteOrigin,
      title: string,
      text: string,
    ) => Effect.Effect<EntryRef, ChatNotFound | FileError | DirectoryError, CurrentActor>;
  }
>()("@starlight/core/Notes") {
  static readonly layer = Layer.effect(Notes)(
    Effect.gen(function* () {
      const chats = yield* ChatStore;
      const projects = yield* Projects;
      const references = yield* References;
      const notesFolders = yield* NotesFolders;
      const audit = yield* AuditLog;

      const sourceOf = Effect.fnUntraced(function* (origin: NoteOrigin) {
        if (origin._tag === "File") {
          const { projectId, ref } = origin;
          const { entry } = yield* projects.locateFile(projectId, ref);
          const base: LinkBase = { _tag: "File", ref };
          const reference: Reference = { _tag: "Entry", ref };
          return { projectId, base, reference, name: entry.name, untitled: UNTITLED };
        }
        const stored = yield* chats.find(origin.id);
        if (Option.isNone(stored)) return yield* new ChatNotFound({ chatId: origin.id });
        const { projectId, title } = stored.value.chat;
        const base: LinkBase = { _tag: "Project", id: projectId };
        return { projectId, base, reference: origin, name: title, untitled: title };
      });

      return Notes.of({
        save: Effect.fn("Notes.save")(function* (origin, title, text) {
          const { projectId, base, reference, name, untitled } = yield* sourceOf(origin);
          const notes = yield* notesFolders.prepare(projectId);
          const linked = yield* relocateLinks(text, notes, (target) =>
            target._tag === "Path"
              ? Effect.option(references.resolve(base, target.path))
              : Effect.succeedNone,
          );
          const from = markdownLink(name, referenceUrl(reference));
          const content = yield* encodeText(`${linked}\n\n---\n\nFrom ${from}\n`);
          const fileName = fileNameOf(title) || fileNameOf(untitled) || UNTITLED;
          const saved = yield* addFile(notes, `${fileName}.md`, content);
          yield* audit.record({
            actor: yield* CurrentActor,
            action: "SaveNote",
            target: JSON.stringify({ origin, saved }),
          });
          return saved;
        }),
      });
    }),
  );
}
