import { AgentProviderId, ChatId } from "@starlight/contracts";
import { DeletedChatStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Row = Schema.Struct({
  id: ChatId,
  provider: AgentProviderId,
  session: Schema.OptionFromNullOr(Schema.String),
});

export const SqliteDeletedChatStoreLive = Layer.effect(DeletedChatStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const list = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Row,
      execute: () => sql`SELECT id, provider, session FROM deleted_chats`,
    });

    return DeletedChatStore.of({
      list: Effect.orDie(list()),
      remove: (id) => sql`DELETE FROM deleted_chats WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
    });
  }),
);
