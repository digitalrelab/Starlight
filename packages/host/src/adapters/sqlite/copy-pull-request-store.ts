import { ProjectId, PullRequestState } from "@starlight/contracts";
import { CopyPullRequestStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Commits = Schema.fromJsonString(Schema.Array(Schema.String));

const Row = Schema.Struct({
  number: Schema.Number,
  branch: Schema.String,
  state: PullRequestState,
  target: Schema.String,
  commits: Commits,
});

export const SqliteCopyPullRequestStoreLive = Layer.effect(CopyPullRequestStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const list = SqlSchema.findAll({
      Request: ProjectId,
      Result: Row,
      execute: (copy) => sql`
        SELECT number, branch, state, target, commits FROM worktree_pull_requests
        WHERE worktree_id = ${copy} ORDER BY number DESC
      `,
    });

    return CopyPullRequestStore.of({
      list: (copy) => Effect.orDie(list(copy)),
      save: (copy, pullRequests) =>
        sql
          .withTransaction(
            Effect.forEach(
              pullRequests,
              ({ number, branch, state, target, commits }) => sql`
                INSERT INTO worktree_pull_requests AS saved (
                  worktree_id, number, branch, state, target, commits
                )
                SELECT
                  project_id, ${number}, ${branch}, ${state}, ${target}, ${Schema.encodeSync(Commits)(commits)}
                FROM worktrees WHERE project_id = ${copy}
                ON CONFLICT DO UPDATE SET
                  branch = excluded.branch,
                  state = excluded.state,
                  target = excluded.target,
                  commits = excluded.commits
                WHERE saved.state <> 'merged'
                  AND (saved.branch, saved.state, saved.target, saved.commits)
                    IS NOT (excluded.branch, excluded.state, excluded.target, excluded.commits)
                RETURNING number
              `,
            ),
          )
          .pipe(
            Effect.map((saved) => saved.some((rows) => rows.length > 0)),
            Effect.orDie,
          ),
    });
  }),
);
