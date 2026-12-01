import { DatabaseUsage } from "@starlight/contracts";
import { DatabaseMeter } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const CHAT_TABLES = ["chats", "chat_messages", "chat_edits", "chat_turns", "queued_messages"];

export const SqliteDatabaseMeterLive = Layer.effect(DatabaseMeter)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const measure = SqlSchema.findOne({
      Request: Schema.Void,
      Result: DatabaseUsage,
      execute: () => sql`
        SELECT chats, used - chats AS library FROM (
          SELECT
            (
              SELECT coalesce(sum(pgsize), 0) FROM dbstat
              WHERE aggregate = TRUE
                AND name IN (SELECT name FROM sqlite_schema WHERE tbl_name IN ${sql.in(CHAT_TABLES)})
            ) AS chats,
            (page_count - freelist_count) * page_size AS used
          FROM pragma_page_count, pragma_freelist_count, pragma_page_size
        )
      `,
    });

    return DatabaseMeter.of({ measure: Effect.orDie(measure()) });
  }),
);
