import { randomUUID } from "node:crypto";
import {
  Actor,
  AgentProviderId,
  ChatMessage,
  ContextSize,
  type Chat,
  ChatId,
  EntryRef,
  foldText,
  Hunk,
  MessagePart,
  ModelChoice,
  ModelId,
  ProjectId,
  type RepositoryHead,
  SettledChatStatus,
  TurnTiming,
} from "@starlight/contracts";
import {
  caughtUp,
  type ChatProgress,
  ChatStore,
  type StoredChat,
  type StoredQueuedMessage,
} from "@starlight/core";
import { Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";
import { insertRows } from "./batched.ts";

const Parts = Schema.Array(MessagePart);

const PendingRewind = Schema.Struct({
  messageId: Schema.String,
  replacement: Schema.NullOr(
    Schema.Struct({ id: Schema.String, parts: Parts, model: ModelChoice, actor: Actor }),
  ),
});

const ChatRow = Schema.Struct({
  id: ChatId,
  project_id: ProjectId,
  worktree_id: Schema.NullOr(ProjectId),
  worktree_base: Schema.NullOr(Schema.String),
  pending_rewind: Schema.NullOr(Schema.fromJsonString(PendingRewind)),
  history_revision: Schema.Number,
  provider: AgentProviderId,
  model: Schema.NullOr(ModelId),
  effort: Schema.NullOr(Schema.String),
  title: Schema.String,
  session: Schema.NullOr(Schema.String),
  context: Schema.NullOr(Schema.fromJsonString(ContextSize)),
  status: SettledChatStatus,
  unread: Schema.BooleanFromBit,
  created_at: Schema.Number,
  updated_at: Schema.Number,
});

const ListedRow = Schema.Struct({ ...ChatRow.fields, branch: Schema.NullOr(Schema.String) });

const MessageRow = Schema.Struct({
  id: Schema.String,
  role: ChatMessage.fields.role,
  parts: Schema.fromJsonString(Parts),
  started_at: Schema.NullOr(Schema.Number),
  created_at: Schema.Number,
  starts_turn: Schema.BooleanFromBit,
  turn_timing: Schema.NullOr(Schema.fromJsonString(TurnTiming)),
});

const QueuedRow = Schema.Struct({
  id: Schema.String,
  parts: MessageRow.fields.parts,
  model: Schema.fromJsonString(ModelChoice),
  actor: Schema.fromJsonString(Actor),
});

const decodeUnfinished = Schema.decodeUnknownOption(Schema.Struct({ ...MessageRow.fields, chat_id: ChatId }));

const toChat = (row: typeof ChatRow.Type): Chat => ({
  id: row.id,
  projectId: row.project_id,
  workingProjectId: row.worktree_id ?? (row.worktree_base === null ? row.project_id : null),
  provider: row.provider,
  model: row.model,
  effort: row.effort,
  title: row.title,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const toHead = (branch: string | null): RepositoryHead | null =>
  branch === null ? null : { _tag: "Branch", name: branch };

const toStored = (row: typeof ChatRow.Type): StoredChat => ({
  chat: toChat(row),
  historyRevision: row.history_revision,
  pendingBase: row.worktree_base,
  pendingRewind: row.pending_rewind,
  session: Option.fromNullishOr(row.session),
  context: row.context,
});

const toMessage = (row: typeof MessageRow.Type): ChatMessage => ({
  id: row.id,
  role: row.role,
  parts: row.parts,
  startedAt: row.started_at,
  createdAt: row.created_at,
  startsTurn: row.starts_turn,
  turnTiming: row.turn_timing,
});

export const SqliteChatStoreLive = Layer.effect(ChatStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const listTitles = SqlSchema.findAll({
      Request: Schema.NullOr(ProjectId),
      Result: Schema.Struct({ id: ChatId, title: Schema.String }),
      execute: (projectId) => sql`
        SELECT id, title FROM chats
        WHERE ${projectId} IS NULL OR project_id = ${projectId}
        ORDER BY updated_at DESC
      `,
    });

    const list = SqlSchema.findAll({
      Request: Schema.Void,
      Result: ListedRow,
      execute: () => sql`
        SELECT chats.*, worktrees.branch FROM chats
        LEFT JOIN worktrees ON worktrees.project_id = chats.worktree_id
        ORDER BY chats.created_at
      `,
    });

    const findChat = SqlSchema.findOneOption({
      Request: ChatId,
      Result: ChatRow,
      execute: (id) => sql`SELECT * FROM chats WHERE id = ${id}`,
    });

    const insertChat = SqlSchema.findOne({
      Request: Schema.Struct({
        projectId: ProjectId,
        base: Schema.NullOr(Schema.String),
        model: ModelChoice,
        title: Schema.String,
      }),
      Result: ChatRow,
      execute: ({ projectId, base, model: { provider, model, effort }, title }) => {
        const now = Date.now();
        return sql`
          INSERT INTO chats (id, project_id, worktree_base, provider, model, effort, title, created_at, updated_at)
          VALUES (${randomUUID()}, ${projectId}, ${base}, ${provider}, ${model}, ${effort}, ${title}, ${now}, ${now})
          RETURNING *
        `;
      },
    });

    const messageColumns = sql`
      id, role, parts, started_at, created_at, turn_timing,
      EXISTS (SELECT 1 FROM chat_turns WHERE message_id = chat_messages.id) AS starts_turn
    `;

    const findMessages = SqlSchema.findAll({
      Request: ChatId,
      Result: MessageRow,
      execute: (id) => sql`
        SELECT ${messageColumns} FROM chat_messages
        WHERE chat_id = ${id} AND unfinished = 0
        ORDER BY created_at, rowid
      `,
    });

    const findTurns = SqlSchema.findAll({
      Request: ChatId,
      Result: Schema.Struct({ id: Schema.String, messageId: Schema.NullOr(Schema.String) }),
      execute: (id) =>
        sql`SELECT id, message_id AS "messageId" FROM chat_turns WHERE chat_id = ${id} ORDER BY position`,
    });

    const findPendingRewinds = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Schema.Struct({ id: ChatId }),
      execute: () => sql`SELECT id FROM chats WHERE pending_rewind IS NOT NULL`,
    });

    const findQueued = SqlSchema.findAll({
      Request: ChatId,
      Result: QueuedRow,
      execute: (id) =>
        sql`SELECT id, parts, model, actor FROM queued_messages WHERE chat_id = ${id} ORDER BY position`,
    });

    const findEdits = SqlSchema.findAll({
      Request: Schema.Struct({ chatId: ChatId, messageId: Schema.String, file: EntryRef }),
      Result: Schema.Struct({ hunks: Schema.fromJsonString(Schema.Array(Hunk)) }),
      execute: ({ chatId, messageId, file }) => sql`
        SELECT hunks FROM chat_edits
        WHERE chat_id = ${chatId} AND message_id = ${messageId}
          AND source = ${file.source} AND entry = ${file.id}
        ORDER BY id
      `,
    });

    const save = (
      chatId: ChatId,
      { id, role, parts, startedAt, createdAt, turnTiming }: ChatMessage,
      unfinished: 0 | 1,
    ) =>
      sql`
        INSERT INTO chat_messages (id, chat_id, role, parts, started_at, created_at, turn_timing, unfinished)
        VALUES (
          ${id}, ${chatId}, ${role}, ${JSON.stringify(parts)}, ${startedAt}, ${createdAt},
          ${turnTiming && JSON.stringify(turnTiming)}, ${unfinished}
        )
        ON CONFLICT (id) DO UPDATE SET
          parts = excluded.parts, created_at = excluded.created_at, turn_timing = excluded.turn_timing,
          unfinished = excluded.unfinished
        WHERE chat_messages.unfinished = 1 OR excluded.unfinished = 0
      `;

    const saveProgress = (id: ChatId, { status, unread }: ChatProgress) =>
      sql`
        UPDATE chats
        SET status = COALESCE(${status}, status), unread = ${Number(unread)}
        WHERE id = ${id}
      `;

    const append = (id: ChatId, message: ChatMessage, progress: ChatProgress | null) =>
      Effect.gen(function* () {
        yield* save(id, message, 0);
        yield* sql`DELETE FROM queued_messages WHERE id = ${message.id}`;
        yield* sql`
          UPDATE chats SET updated_at = ${message.createdAt}, history_revision = history_revision + 1
          WHERE id = ${id}
        `;
        if (progress) yield* saveProgress(id, progress);
      });

    const addQueued = (chatId: ChatId, { id, parts, model, actor }: StoredQueuedMessage) =>
      sql`
        INSERT INTO queued_messages (id, chat_id, parts, model, actor)
        VALUES (${id}, ${chatId}, ${JSON.stringify(parts)}, ${JSON.stringify(model)}, ${JSON.stringify(actor)})
      `;

    const replaceSession = (id: ChatId, session: string | null) =>
      Effect.gen(function* () {
        yield* sql`
          INSERT INTO cleanups (kind, target)
          SELECT provider || '-session', session FROM chats
          WHERE id = ${id} AND session IS NOT NULL AND session IS NOT ${session}
          ON CONFLICT DO NOTHING
        `;
        yield* sql`UPDATE chats SET session = ${session} WHERE id = ${id}`;
      });

    return ChatStore.of({
      search: (query, limit, projectId) => {
        const term = foldText(query);
        return listTitles(projectId).pipe(
          Effect.map((chats) => chats.filter(({ title }) => foldText(title).includes(term)).slice(0, limit)),
          Effect.orDie,
        );
      },
      list: list().pipe(
        Effect.map((rows) =>
          rows.map((row) => ({
            ...toChat(row),
            status: row.status,
            unread: row.unread,
            head: toHead(row.branch),
          })),
        ),
        Effect.orDie,
      ),
      find: (id) => findChat(id).pipe(Effect.map(Option.map(toStored)), Effect.orDie),
      messages: (id) =>
        findMessages(id).pipe(
          Effect.map((rows) => rows.map(toMessage)),
          Effect.orDie,
        ),
      create: (input) => insertChat(input).pipe(Effect.map(toStored), Effect.orDie),
      removeMessage: (id, messageId) =>
        sql
          .withTransaction(
            Effect.gen(function* () {
              yield* sql`DELETE FROM chat_messages WHERE chat_id = ${id} AND id = ${messageId}`;
              yield* sql`UPDATE chats SET history_revision = history_revision + 1 WHERE id = ${id}`;
            }),
          )
          .pipe(Effect.orDie),
      queue: (id) => findQueued(id).pipe(Effect.orDie),
      addQueued: (id, queued) => addQueued(id, queued).pipe(Effect.asVoid, Effect.orDie),
      removeQueued: (id, messageId) =>
        sql`DELETE FROM queued_messages WHERE id = ${messageId} AND chat_id = ${id} RETURNING id`.pipe(
          Effect.map((removed) => removed.length > 0),
          Effect.orDie,
        ),
      append: (id, message, progress) =>
        sql.withTransaction(append(id, message, progress)).pipe(Effect.orDie),
      startTurn: (id, turnId, prompt) =>
        sql
          .withTransaction(
            Effect.gen(function* () {
              if (prompt) yield* append(id, prompt, caughtUp);
              yield* sql`
                INSERT INTO chat_turns (id, chat_id, message_id) VALUES (${turnId}, ${id}, ${prompt?.id ?? null})
              `;
            }),
          )
          .pipe(Effect.orDie),
      turns: (id) => findTurns(id).pipe(Effect.orDie),
      setPendingRewind: (id, rewind) =>
        sql`UPDATE chats SET pending_rewind = ${rewind && JSON.stringify(rewind)} WHERE id = ${id}`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
      pendingRewinds: findPendingRewinds().pipe(
        Effect.map((rows) => rows.map(({ id }) => id)),
        Effect.orDie,
      ),
      rewind: (id, { messageId, replacement, removedIds, since, keptUpdates, renamedTurns, ...cut }) => {
        const session = Option.getOrNull(cut.session);
        return sql
          .withTransaction(
            Effect.gen(function* () {
              yield* sql`
                DELETE FROM chat_messages
                WHERE chat_id = ${id}
                  AND (unfinished = 1 OR id IN (SELECT value FROM json_each(${JSON.stringify(removedIds)})))
              `;
              yield* sql`
                DELETE FROM chat_edits
                WHERE chat_id = ${id}
                  AND message_id NOT IN (SELECT id FROM chat_messages WHERE chat_id = ${id})
              `;
              yield* sql`DELETE FROM queued_messages WHERE chat_id = ${id}`;
              if (replacement) yield* addQueued(id, replacement);
              yield* sql`DELETE FROM running_processes WHERE chat_id = ${id} AND started_at >= ${since}`;
              yield* sql`
                DELETE FROM chat_turns
                WHERE chat_id = ${id}
                  AND position >= (SELECT position FROM chat_turns WHERE message_id = ${messageId})
              `;
              yield* Effect.forEach(
                renamedTurns,
                ([previous, next]) => sql`UPDATE chat_turns SET id = ${next} WHERE id = ${previous}`,
                { discard: true },
              );
              yield* replaceSession(id, session);
              yield* sql`
                UPDATE chats SET pending_rewind = NULL, context = NULL, history_revision = history_revision + 1
                WHERE id = ${id}
              `;
              yield* saveProgress(id, caughtUp);
              if (keptUpdates) yield* save(id, keptUpdates, 0);
            }),
          )
          .pipe(Effect.orDie);
      },
      saveUnfinished: (id, reply) => save(id, reply, 1).pipe(Effect.asVoid, Effect.orDie),
      unfinished: sql`SELECT chat_id, ${messageColumns} FROM chat_messages WHERE unfinished = 1`.pipe(
        Effect.map((rows) =>
          rows
            .flatMap((row) => Option.toArray(decodeUnfinished(row)))
            .map((row) => ({ chatId: row.chat_id, reply: toMessage(row) })),
        ),
        Effect.orDie,
      ),
      addEdits: (id, messageId, edits) =>
        insertRows(
          sql,
          "chat_edits",
          edits.map(({ ref, hunks }) => ({
            chat_id: id,
            message_id: messageId,
            source: ref.source,
            entry: ref.id,
            hunks: JSON.stringify(hunks),
          })),
        ).pipe(Effect.orDie),
      edits: (chatId, messageId, file) =>
        findEdits({ chatId, messageId, file }).pipe(
          Effect.map((rows) => rows.flatMap(({ hunks }) => hunks)),
          Effect.orDie,
        ),
      saveModel: (id, { model, effort }) =>
        sql`UPDATE chats SET model = ${model}, effort = ${effort} WHERE id = ${id}`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
      markRead: (ids) =>
        sql`
          UPDATE chats SET unread = 0
          WHERE id IN (SELECT value FROM json_each(${JSON.stringify(ids)}))
        `.pipe(Effect.asVoid, Effect.orDie),
      rename: (id, title) =>
        sql`UPDATE chats SET title = ${title} WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
      replaceTitle: (id, previous, title) =>
        sql`UPDATE chats SET title = ${title} WHERE id = ${id} AND title = ${previous} RETURNING id`.pipe(
          Effect.map((replaced) => replaced.length > 0),
          Effect.orDie,
        ),
      remove: (id) => sql`DELETE FROM chats WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
      saveContext: (id, context) =>
        sql`UPDATE chats SET context = ${context && JSON.stringify(context)} WHERE id = ${id}`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
      saveSession: (id, session) => sql.withTransaction(replaceSession(id, session)).pipe(Effect.orDie),
    });
  }),
);
