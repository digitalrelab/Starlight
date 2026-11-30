import { randomUUID } from "node:crypto";
import {
  DEFAULT_PROJECT_ICON,
  EntryId,
  Mount,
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
  mounts: Schema.fromJsonString(Schema.Array(Mount)),
});

const toProject = (row: typeof Row.Type): Project => ({
  id: row.id,
  name: row.name,
  icon: row.icon ?? DEFAULT_PROJECT_ICON,
  createdAt: row.created_at,
  mounts: row.mounts,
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
      SELECT p.id, p.name, p.icon, p.created_at, (
        SELECT json_group_array(
          json_object('root', json_object('source', m.source, 'id', m.root), 'name', m.name)
          ORDER BY m.position
        )
        FROM mounts m WHERE m.project_id = p.id
      ) AS mounts
      FROM projects p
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

    const insertProject = (id: ProjectId, name: string) =>
      sql`INSERT INTO projects (id, name, created_at) VALUES (${id}, ${name}, ${Date.now()})`;

    const insertMount = (id: ProjectId, mount: Mount) => sql`
      INSERT INTO mounts (project_id, position, source, root, name)
      VALUES (
        ${id},
        (SELECT coalesce(max(position) + 1, 0) FROM mounts WHERE project_id = ${id}),
        ${mount.root.source},
        ${mount.root.id},
        ${mount.name}
      )
      ON CONFLICT DO NOTHING
    `;

    return ProjectStore.of({
      create: ({ name, mounts }) => {
        const id = ProjectId.make(randomUUID());
        return sql
          .withTransaction(
            Effect.gen(function* () {
              yield* insertProject(id, name);
              for (const mount of mounts) yield* insertMount(id, mount);
              return yield* findExisting(id);
            }),
          )
          .pipe(Effect.map(toProject), Effect.orDie);
      },
      createCopy: ({ name, mount }, worktree) => {
        const projectId = ProjectId.make(randomUUID());
        const { repository, folder, branch, start, base } = worktree;
        return sql
          .withTransaction(
            Effect.gen(function* () {
              yield* insertProject(projectId, name);
              yield* insertMount(projectId, { root: folder, name: mount });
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
      addMount: (id, mount) => insertMount(id, mount).pipe(Effect.asVoid, Effect.orDie),
      removeMount: (id, root, uncovered) =>
        sql
          .withTransaction(
            Effect.gen(function* () {
              yield* sql`
                DELETE FROM mounts WHERE project_id = ${id} AND source = ${root.source} AND root = ${root.id}
              `;
              for (const ref of uncovered) {
                yield* sql`
                  DELETE FROM favorites WHERE project_id = ${id} AND source = ${ref.source} AND entry = ${ref.id}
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
