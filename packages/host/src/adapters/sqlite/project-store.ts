import { randomUUID } from "node:crypto";
import {
  DEFAULT_PROJECT_ICON,
  EntryId,
  type EntryRef,
  type Project,
  ProjectIcon,
  ProjectId,
  SourceId,
} from "@starlight/contracts";
import { type ProjectCopy, ProjectStore } from "@starlight/core";
import { Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const IconJson = Schema.fromJsonString(ProjectIcon);

const Row = Schema.Struct({
  id: ProjectId,
  name: Schema.String,
  icon: Schema.NullOr(IconJson),
  created_at: Schema.Number,
  source: SourceId,
  entry: EntryId,
  folder_name: Schema.String,
});

const toProject = (row: typeof Row.Type): Project => ({
  id: row.id,
  name: row.name,
  icon: row.icon ?? DEFAULT_PROJECT_ICON,
  createdAt: row.created_at,
  folder: { ref: { source: row.source, id: row.entry }, name: row.folder_name },
});

const CopyRow = Schema.Struct({
  project_id: ProjectId,
  source: SourceId,
  repository: EntryId,
  folder: EntryId,
  branch: Schema.String,
  start: Schema.String,
  base: Schema.NullOr(Schema.String),
});

const toCopy = (row: typeof CopyRow.Type): ProjectCopy => ({
  projectId: row.project_id,
  repository: { source: row.source, id: row.repository },
  folder: { source: row.source, id: row.folder },
  branch: row.branch,
  start: row.start,
  base: row.base,
});

export const SqliteProjectStoreLive = Layer.effect(ProjectStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const select = sql`
      SELECT p.id, p.name, p.icon, p.created_at, f.source, f.entry, f.name AS folder_name
      FROM projects p JOIN project_folders f ON f.project_id = p.id
    `;

    const byId = (id: string) => sql`${select} WHERE p.id = ${id}`;
    const findById = SqlSchema.findOneOption({ Request: ProjectId, Result: Row, execute: byId });
    const findExisting = SqlSchema.findOne({ Request: ProjectId, Result: Row, execute: byId });

    const list = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Row,
      execute: () => sql`
        ${select} WHERE p.id NOT IN (SELECT project_id FROM worktrees) ORDER BY p.created_at, p.id
      `,
    });

    const copies = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Row,
      execute: () => sql`${select} WHERE p.id IN (SELECT project_id FROM worktrees)`,
    });

    const findCopy = SqlSchema.findOneOption({
      Request: ProjectId,
      Result: CopyRow,
      execute: (id) => sql`SELECT * FROM worktrees WHERE project_id = ${id}`,
    });

    const insertProject = ({ id, name, icon, folder }: Omit<Project, "createdAt">) =>
      Effect.andThen(
        sql`
          INSERT INTO projects (id, name, icon, created_at)
          VALUES (${id}, ${name}, ${Schema.encodeSync(IconJson)(icon)}, ${Date.now()})
        `,
        sql`
          INSERT INTO project_folders (project_id, source, entry, name)
          VALUES (${id}, ${folder.ref.source}, ${folder.ref.id}, ${folder.name})
        `,
      );

    const at = (id: ProjectId, ref: EntryRef) =>
      sql`project_id = ${id} AND source = ${ref.source} AND entry = ${ref.id}`;

    return ProjectStore.of({
      create: (project) =>
        sql
          .withTransaction(Effect.andThen(insertProject(project), findExisting(project.id)))
          .pipe(Effect.map(toProject), Effect.orDie),
      createCopy: (project, worktree, chatId) => {
        const projectId = ProjectId.make(randomUUID());
        const { repository, folder, branch, start, base } = worktree;
        return sql
          .withTransaction(
            Effect.gen(function* () {
              yield* insertProject({
                ...project,
                id: projectId,
                icon: DEFAULT_PROJECT_ICON,
                folder: { ...project.folder, ref: folder },
              });
              yield* sql`
                INSERT INTO worktrees (project_id, source, repository, folder, branch, start, base)
                VALUES (
                  ${projectId},
                  ${folder.source},
                  ${repository.id},
                  ${folder.id},
                  ${branch},
                  ${start},
                  ${base}
                )
              `;
              const linked = yield* sql`
                UPDATE chats SET worktree_id = ${projectId}, worktree_base = NULL
                WHERE id = ${chatId} AND worktree_id IS NULL
                RETURNING id
              `;
              if (linked.length === 0)
                return yield* Effect.fail(new Error("This chat was deleted or already has a copy."));
              return { projectId, ...worktree };
            }),
          )
          .pipe(Effect.orDie);
      },
      findCopy: (id) => findCopy(id).pipe(Effect.map(Option.map(toCopy)), Effect.orDie),
      setBranch: (copy, branch) =>
        sql`UPDATE worktrees SET branch = ${branch} WHERE project_id = ${copy}`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
      rename: (id, name) =>
        sql`UPDATE projects SET name = ${name} WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
      setIcon: (id, icon) =>
        sql`UPDATE projects SET icon = ${Schema.encodeSync(IconJson)(icon)} WHERE id = ${id}`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
      remove: (id) =>
        sql
          .withTransaction(
            Effect.andThen(
              sql`DELETE FROM chats WHERE project_id = ${id}`,
              sql`DELETE FROM projects WHERE id = ${id}`,
            ),
          )
          .pipe(Effect.asVoid, Effect.orDie),
      changeFolder: (id, folder, moves) =>
        sql
          .withTransaction(
            Effect.gen(function* () {
              yield* sql`
                UPDATE project_folders SET source = ${folder.source}, entry = ${folder.id}
                WHERE project_id = ${id}
              `;
              for (const { ref, to } of moves) {
                yield* sql`
                  UPDATE OR REPLACE favorites SET source = ${to.source}, entry = ${to.id}
                  WHERE ${at(id, ref)}
                `;
                yield* sql`
                  UPDATE notes_folders SET source = ${to.source}, entry = ${to.id} WHERE ${at(id, ref)}
                `;
              }
            }),
          )
          .pipe(Effect.orDie),
      findById: (id) => findById(id).pipe(Effect.map(Option.map(toProject)), Effect.orDie),
      list: list(undefined).pipe(
        Effect.map((rows) => rows.map(toProject)),
        Effect.orDie,
      ),
      copies: copies(undefined).pipe(
        Effect.map((rows) => rows.map(toProject)),
        Effect.orDie,
      ),
    });
  }),
);
