import { EntryId, ProjectId, SourceId } from "@starlight/contracts";
import { NotesFolderStore, type ProjectEntry } from "@starlight/core";
import { Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Row = Schema.Struct({ project_id: ProjectId, source: SourceId, entry: EntryId });

const toEntry = ({ project_id, source, entry }: typeof Row.Type): ProjectEntry => ({
  projectId: project_id,
  ref: { source, id: entry },
});

export const SqliteNotesFolderStoreLive = Layer.effect(NotesFolderStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const find = SqlSchema.findOneOption({
      Request: ProjectId,
      Result: Row,
      execute: (projectId) => sql`SELECT * FROM notes_folders WHERE project_id = ${projectId}`,
    });

    const list = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Row,
      execute: () => sql`SELECT * FROM notes_folders`,
    });

    return NotesFolderStore.of({
      find: (projectId) =>
        find(projectId).pipe(Effect.map(Option.map((row) => toEntry(row).ref)), Effect.orDie),
      list: list(undefined).pipe(
        Effect.map((rows) => rows.map(toEntry)),
        Effect.orDie,
      ),
      save: (projectId, { source, id }) =>
        sql`
          INSERT INTO notes_folders ${sql.insert({ project_id: projectId, source, entry: id })}
          ON CONFLICT (project_id) DO UPDATE SET source = excluded.source, entry = excluded.entry
        `.pipe(Effect.asVoid, Effect.orDie),
      remove: (projectId) =>
        sql`DELETE FROM notes_folders WHERE project_id = ${projectId}`.pipe(Effect.asVoid, Effect.orDie),
    });
  }),
);
