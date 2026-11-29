import type { SettingStore } from "@starlight/core";
import { Effect, Option, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

export const makeSettingStore = <A>(key: string, Value: Schema.Codec<A, string>) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const load = SqlSchema.findOneOption({
      Request: Schema.Void,
      Result: Schema.Struct({ value: Value }),
      execute: () => sql`SELECT value FROM settings WHERE key = ${key}`,
    });

    const store: SettingStore<A> = {
      load: load(undefined).pipe(Effect.map(Option.map(({ value }) => value)), Effect.orDie),
      save: (value: A) =>
        sql`
          INSERT INTO settings ${sql.insert({ key, value: Schema.encodeSync(Value)(value) })}
          ON CONFLICT (key) DO UPDATE SET value = excluded.value
        `.pipe(Effect.asVoid, Effect.orDie),
    };
    return store;
  });
