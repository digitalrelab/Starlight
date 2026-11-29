import { GitSetting, RepositoryId } from "@starlight/contracts";
import { GitSettingStore } from "@starlight/core";
import { Effect, Layer } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

export const SqliteGitSettingStoreLive = Layer.effect(GitSettingStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const allowed = SqlSchema.findAll({
      Request: RepositoryId,
      Result: GitSetting,
      execute: (id) => sql`SELECT key, value FROM allowed_git_settings WHERE repository_id = ${id}`,
    });

    return GitSettingStore.of({
      allowed: (id) => Effect.orDie(allowed(id)),
      allow: (id, settings) =>
        sql
          .withTransaction(
            Effect.forEach(
              settings,
              ({ key, value }) => sql`
                INSERT INTO allowed_git_settings ${sql.insert({ repository_id: id, key, value })}
                ON CONFLICT (repository_id, key, value) DO NOTHING
              `,
              { discard: true },
            ),
          )
          .pipe(Effect.orDie),
      revoke: (id) =>
        sql`DELETE FROM allowed_git_settings WHERE repository_id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
    });
  }),
);
