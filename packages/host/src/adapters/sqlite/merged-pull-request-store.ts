import { ProjectId } from "@starlight/contracts";
import { MergedPullRequestStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Commits = Schema.fromJsonString(Schema.Array(Schema.String));

const Row = Schema.Struct({
  number: Schema.Number,
  branch: Schema.String,
  target: Schema.String,
  commits: Commits,
});

export const SqliteMergedPullRequestStoreLive = Layer.effect(MergedPullRequestStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const list = SqlSchema.findAll({
      Request: ProjectId,
      Result: Row,
      execute: (copy) => sql`
        SELECT number, branch, target, commits FROM merged_pull_requests
        WHERE worktree_id = ${copy} ORDER BY number DESC
      `,
    });

    return MergedPullRequestStore.of({
      list: (copy) => Effect.orDie(list(copy)),
      add: (copy, pullRequests) =>
        sql
          .withTransaction(
            Effect.forEach(
              pullRequests,
              ({ number, branch, target, commits }) => sql`
                INSERT INTO merged_pull_requests (worktree_id, number, branch, target, commits)
                SELECT project_id, ${number}, ${branch}, ${target}, ${Schema.encodeSync(Commits)(commits)}
                FROM worktrees WHERE project_id = ${copy}
                ON CONFLICT DO NOTHING
                RETURNING number
              `,
            ),
          )
          .pipe(
            Effect.map((added) => added.some((rows) => rows.length > 0)),
            Effect.orDie,
          ),
    });
  }),
);
