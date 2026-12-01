import { ProjectId, PullRequestMerged, PullRequestState } from "@starlight/contracts";
import { CopyPullRequestStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Commits = Schema.fromJsonString(Schema.Array(Schema.String));

const Row = Schema.Struct({
  number: Schema.Number,
  branch: Schema.String,
  state: PullRequestState,
  target: Schema.String,
  mergeBase: Schema.NullOr(Schema.String),
  commits: Commits,
});

export const SqliteCopyPullRequestStoreLive = Layer.effect(CopyPullRequestStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const list = SqlSchema.findAll({
      Request: ProjectId,
      Result: Row,
      execute: (copy) => sql`
        SELECT number, branch, state, target, merge_base AS "mergeBase", commits
        FROM worktree_pull_requests
        WHERE worktree_id = ${copy} ORDER BY number DESC
      `,
    });

    const unreportedMerges = SqlSchema.findAll({
      Request: ProjectId,
      Result: PullRequestMerged,
      execute: (copy) => sql`
        SELECT 'PullRequestMerged' AS "_tag", number, target, unreported_merge AS "by"
        FROM worktree_pull_requests
        WHERE worktree_id = ${copy} AND unreported_merge IS NOT NULL ORDER BY number
      `,
    });

    return CopyPullRequestStore.of({
      list: (copy) => Effect.orDie(list(copy)),
      save: (copy, pullRequests) =>
        sql
          .withTransaction(
            Effect.forEach(
              pullRequests,
              ({ number, branch, state, target, mergeBase, commits }) => sql`
                INSERT INTO worktree_pull_requests AS saved (
                  worktree_id, number, branch, state, target, merge_base, commits
                )
                SELECT
                  project_id,
                  ${number},
                  ${branch},
                  ${state},
                  ${target},
                  ${mergeBase},
                  ${Schema.encodeSync(Commits)(commits)}
                FROM worktrees WHERE project_id = ${copy}
                ON CONFLICT DO UPDATE SET
                  branch = excluded.branch,
                  state = excluded.state,
                  target = excluded.target,
                  merge_base = coalesce(
                    excluded.merge_base, iif(saved.target = excluded.target, saved.merge_base, NULL)
                  ),
                  commits = excluded.commits,
                  unreported_merge = iif(excluded.state = 'merged', 'Unknown', NULL)
                WHERE saved.state <> 'merged'
                  AND (saved.branch, saved.state, saved.target, saved.merge_base, saved.commits) IS NOT (
                    excluded.branch,
                    excluded.state,
                    excluded.target,
                    coalesce(excluded.merge_base, saved.merge_base),
                    excluded.commits
                  )
                RETURNING number
              `,
            ),
          )
          .pipe(
            Effect.map((saved) => saved.some((rows) => rows.length > 0)),
            Effect.orDie,
          ),
      saveUserMerge: (copy, number) =>
        sql`
          UPDATE worktree_pull_requests SET state = 'merged', unreported_merge = 'User'
          WHERE worktree_id = ${copy} AND number = ${number} AND state <> 'merged'
        `.pipe(Effect.asVoid, Effect.orDie),
      unreportedMerges: (copy) => Effect.orDie(unreportedMerges(copy)),
      markMergeReported: (copy, number) =>
        sql`
          UPDATE worktree_pull_requests SET unreported_merge = NULL
          WHERE worktree_id = ${copy} AND number = ${number}
        `.pipe(Effect.asVoid, Effect.orDie),
    });
  }),
);
