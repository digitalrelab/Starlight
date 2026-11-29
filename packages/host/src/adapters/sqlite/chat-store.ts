import { randomUUID } from "node:crypto";
import {
  AgentProviderId,
  ChatMessage,
  type Chat,
  ChatAccess,
  ChatId,
  type ChatRepository,
  EntryId,
  MessagePart,
  ModelId,
  ProjectId,
  RepositoryId,
  SettledChatStatus,
  SourceId,
} from "@starlight/contracts";
import { ChatStore } from "@starlight/core";
import { Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const containing = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

const ChatRow = Schema.Struct({
  id: ChatId,
  project_id: Schema.NullOr(ProjectId),
  provider: AgentProviderId,
  model: Schema.NullOr(ModelId),
  effort: Schema.NullOr(Schema.String),
  access: ChatAccess,
  title: Schema.String,
  session: Schema.NullOr(Schema.String),
  status: SettledChatStatus,
  created_at: Schema.Number,
  updated_at: Schema.Number,
});

const ChatSummaryRow = Schema.Struct({ ...ChatRow.fields, favorite: Schema.BooleanFromBit });

const MessageRow = Schema.Struct({
  id: Schema.String,
  role: ChatMessage.fields.role,
  parts: Schema.fromJsonString(Schema.Array(MessagePart)),
  created_at: Schema.Number,
});

const RepositoryRow = Schema.Struct({ repository_id: RepositoryId, source: SourceId, folder: EntryId });

const decodeUnfinished = Schema.decodeUnknownOption(Schema.Struct({ ...MessageRow.fields, chat_id: ChatId }));

const toChat = (row: typeof ChatRow.Type): Chat => ({
  id: row.id,
  projectId: row.project_id,
  provider: row.provider,
  model: row.model,
  effort: row.effort,
  access: row.access,
  title: row.title,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const toMessage = (row: typeof MessageRow.Type): ChatMessage => ({
  id: row.id,
  role: row.role,
  parts: row.parts,
  createdAt: row.created_at,
});

export const SqliteChatStoreLive = Layer.effect(ChatStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const search = SqlSchema.findAll({
      Request: Schema.Struct({ query: Schema.String, limit: Schema.Number }),
      Result: ChatRow,
      execute: ({ query, limit }) =>
        sql`SELECT * FROM chats WHERE title LIKE ${containing(query)} ESCAPE '\\' ORDER BY updated_at DESC LIMIT ${limit}`,
    });

    const list = SqlSchema.findAll({
      Request: Schema.Void,
      Result: ChatSummaryRow,
      execute: () => sql`
        SELECT *, EXISTS (
          SELECT 1 FROM favorites WHERE project_id = chats.project_id AND chat_id = chats.id
        ) AS favorite
        FROM chats
        ORDER BY created_at
      `,
    });

    const findChat = SqlSchema.findOneOption({
      Request: ChatId,
      Result: ChatRow,
      execute: (id) => sql`SELECT * FROM chats WHERE id = ${id}`,
    });

    const findMessages = SqlSchema.findAll({
      Request: ChatId,
      Result: MessageRow,
      execute: (id) =>
        sql`SELECT id, role, parts, created_at FROM chat_messages WHERE chat_id = ${id} AND unfinished = 0 ORDER BY created_at`,
    });

    const save = (chatId: ChatId, { id, role, parts, createdAt }: ChatMessage, unfinished: 0 | 1) =>
      sql`
        INSERT INTO chat_messages (id, chat_id, role, parts, created_at, unfinished)
        VALUES (${id}, ${chatId}, ${role}, ${JSON.stringify(parts)}, ${createdAt}, ${unfinished})
        ON CONFLICT (id) DO UPDATE SET
          parts = excluded.parts, created_at = excluded.created_at, unfinished = excluded.unfinished
      `;

    const findRepositories = SqlSchema.findAll({
      Request: ChatId,
      Result: RepositoryRow,
      execute: (id) =>
        sql`SELECT repository_id, source, folder FROM chat_repositories WHERE chat_id = ${id} ORDER BY position`,
    });

    const addRepositories = (chatId: ChatId, repositories: ReadonlyArray<ChatRepository>) =>
      Effect.forEach(
        repositories,
        ({ id, folder }, position) => sql`
          INSERT INTO chat_repositories (chat_id, repository_id, position, source, folder)
          VALUES (${chatId}, ${id}, ${position}, ${folder.source}, ${folder.id})
          ON CONFLICT (chat_id, repository_id) DO NOTHING
        `,
        { discard: true },
      );

    return ChatStore.of({
      search: (query, limit) =>
        search({ query, limit }).pipe(
          Effect.map((rows) => rows.map(toChat)),
          Effect.orDie,
        ),
      list: list().pipe(
        Effect.map((rows) =>
          rows.map((row) => ({ ...toChat(row), status: row.status, favorite: row.favorite })),
        ),
        Effect.orDie,
      ),
      find: (id) =>
        findChat(id).pipe(
          Effect.map(
            Option.map((row) => ({ chat: toChat(row), session: Option.fromNullishOr(row.session) })),
          ),
          Effect.orDie,
        ),
      messages: (id) =>
        findMessages(id).pipe(
          Effect.map((rows) => rows.map(toMessage)),
          Effect.orDie,
        ),
      create: ({ projectId, model: { provider, model, effort }, access, title, repositories }) =>
        sql
          .withTransaction(
            Effect.gen(function* () {
              const now = Date.now();
              const chat: Chat = {
                id: ChatId.make(randomUUID()),
                projectId,
                provider,
                model,
                effort,
                access,
                title,
                createdAt: now,
                updatedAt: now,
              };
              yield* sql`
                INSERT INTO chats (id, project_id, provider, model, effort, access, title, created_at, updated_at)
                VALUES (${chat.id}, ${projectId}, ${provider}, ${model}, ${effort}, ${access}, ${title}, ${now}, ${now})
              `;
              yield* addRepositories(chat.id, repositories);
              return chat;
            }),
          )
          .pipe(Effect.orDie),
      repositories: (id) =>
        findRepositories(id).pipe(
          Effect.map((rows) =>
            rows.map((row) => ({ id: row.repository_id, folder: { source: row.source, id: row.folder } })),
          ),
          Effect.orDie,
        ),
      setRepositories: (id, repositories) =>
        sql
          .withTransaction(
            Effect.andThen(
              sql`DELETE FROM chat_repositories WHERE chat_id = ${id}`,
              addRepositories(id, repositories),
            ),
          )
          .pipe(Effect.orDie),
      append: (id, message, status) =>
        sql
          .withTransaction(
            Effect.gen(function* () {
              yield* save(id, message, 0);
              yield* sql`UPDATE chats SET updated_at = ${message.createdAt}, status = ${status} WHERE id = ${id}`;
            }),
          )
          .pipe(Effect.orDie),
      saveUnfinished: (id, reply) => save(id, reply, 1).pipe(Effect.asVoid, Effect.orDie),
      unfinished:
        sql`SELECT id, chat_id, role, parts, created_at FROM chat_messages WHERE unfinished = 1`.pipe(
          Effect.map((rows) =>
            rows
              .flatMap((row) => Option.toArray(decodeUnfinished(row)))
              .map((row) => ({ chatId: row.chat_id, reply: toMessage(row) })),
          ),
          Effect.orDie,
        ),
      saveModel: (id, { model, effort }) =>
        sql`UPDATE chats SET model = ${model}, effort = ${effort} WHERE id = ${id}`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
      saveAccess: (id, access) =>
        sql`UPDATE chats SET access = ${access} WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
      markRead: (id) =>
        sql`UPDATE chats SET status = 'idle' WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
      rename: (id, title) =>
        sql`UPDATE chats SET title = ${title} WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
      remove: (id) =>
        sql
          .withTransaction(
            Effect.gen(function* () {
              yield* sql`DELETE FROM chat_messages WHERE chat_id = ${id}`;
              yield* sql`DELETE FROM chats WHERE id = ${id}`;
            }),
          )
          .pipe(Effect.orDie),
      saveSession: (id, session) =>
        sql`UPDATE chats SET session = ${session} WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
    });
  }),
);
