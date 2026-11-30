import { ChatId, LiveCard, LiveCardContent } from "@starlight/contracts";
import { LiveCardStore, LiveCardTarget } from "@starlight/core";
import { Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const TargetRow = Schema.Struct({ target: Schema.fromJsonString(LiveCardTarget) });

const CardRow = Schema.Struct({
  ...LiveCard.fields,
  chat_id: ChatId,
  content: Schema.fromJsonString(LiveCardContent),
});

const toCard = ({ id, content, problem }: typeof CardRow.Type): LiveCard => ({ id, content, problem });

export const SqliteLiveCardStoreLive = Layer.effect(LiveCardStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const list = SqlSchema.findAll({
      Request: ChatId,
      Result: CardRow,
      execute: (chatId) =>
        sql`SELECT id, chat_id, content, problem FROM live_cards WHERE chat_id = ${chatId} ORDER BY rowid`,
    });

    const findTarget = SqlSchema.findOneOption({
      Request: Schema.Struct({ chatId: ChatId, id: Schema.String }),
      Result: TargetRow,
      execute: ({ chatId, id }) =>
        sql`SELECT target FROM live_cards WHERE chat_id = ${chatId} AND id = ${id}`,
    });

    const followed = SqlSchema.findAll({
      Request: Schema.Void,
      Result: TargetRow,
      execute: () => sql`SELECT DISTINCT target FROM live_cards WHERE followed = 1`,
    });

    const insert = SqlSchema.findOne({
      Request: Schema.Struct({
        id: Schema.String,
        chatId: ChatId,
        target: LiveCardTarget,
        content: LiveCardContent,
      }),
      Result: CardRow,
      execute: ({ id, chatId, target, content }) => sql`
        INSERT INTO live_cards (id, chat_id, target, content)
        VALUES (${id}, ${chatId}, ${JSON.stringify(target)}, ${JSON.stringify(content)})
        ON CONFLICT (chat_id, target) DO UPDATE SET content = excluded.content, problem = NULL
        RETURNING id, chat_id, content, problem
      `,
    });

    const update = SqlSchema.findAll({
      Request: Schema.Struct({
        target: LiveCardTarget,
        content: Schema.NullOr(LiveCardContent),
        problem: Schema.NullOr(Schema.String),
        followed: Schema.Boolean,
      }),
      Result: CardRow,
      execute: ({ target, content, problem, followed: follows }) => {
        const next = content && JSON.stringify(content);
        const flag = follows ? 1 : 0;
        return sql`
          UPDATE live_cards
          SET content = coalesce(${next}, content), problem = ${problem}, followed = ${flag}
          WHERE target = ${JSON.stringify(target)}
            AND (content IS NOT coalesce(${next}, content) OR problem IS NOT ${problem} OR followed != ${flag})
          RETURNING id, chat_id, content, problem
        `;
      },
    });

    return LiveCardStore.of({
      list: (chatId) =>
        list(chatId).pipe(
          Effect.map((rows) => rows.map(toCard)),
          Effect.orDie,
        ),
      findTarget: (chatId, id) =>
        findTarget({ chatId, id }).pipe(Effect.map(Option.map(({ target }) => target)), Effect.orDie),
      followed: followed().pipe(
        Effect.map((rows) => rows.map(({ target }) => target)),
        Effect.orDie,
      ),
      isFollowed: (target) =>
        sql`SELECT 1 FROM live_cards WHERE target = ${JSON.stringify(target)} AND followed = 1 LIMIT 1`.pipe(
          Effect.map((rows) => rows.length > 0),
          Effect.orDie,
        ),
      add: (card) => insert(card).pipe(Effect.map(toCard), Effect.orDie),
      update: (target, change) =>
        update({ target, ...change }).pipe(
          Effect.map((rows) => rows.map((row) => ({ chatId: row.chat_id, card: toCard(row) }))),
          Effect.orDie,
        ),
    });
  }),
);
