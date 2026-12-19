import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node";
import { Effect, Layer } from "effect";
import { SqlClient } from "effect/sql";
import { SqliteAgentAccessStoreLive } from "./agent-access-store.ts";
import { SqliteAuditLogLive } from "./audit-log.ts";
import { SqliteChatStoreLive } from "./chat-store.ts";
import { SqliteChatNamingStoreLive } from "./chat-naming-store.ts";
import { SqliteCheckpointStoreLive } from "./checkpoint-store.ts";
import { SqliteCleanupStoreLive } from "./cleanup-store.ts";
import { SqliteCopyPullRequestStoreLive } from "./copy-pull-request-store.ts";
import { SqliteDatabaseMeterLive } from "./database-meter.ts";
import { SqliteEntryStoreLive } from "./entry-store.ts";
import { SqliteFavoriteStoreLive } from "./favorite-store.ts";
import { SqliteFactStoreLive } from "./fact-store.ts";
import { SqliteHeldWorkStoreLive } from "./held-work-store.ts";
import { SqliteIgnoreStoreLive } from "./ignore-store.ts";
import { SqliteLinkUpdateStoreLive } from "./link-update-store.ts";
import { migrations } from "./migrations.ts";
import { SqliteMessageSuggestionsStoreLive } from "./message-suggestions-store.ts";
import { SqliteNotesFolderStoreLive } from "./notes-folder-store.ts";
import { SqliteGenerationStoreLive } from "./generation-store.ts";
import { SqliteProcessStoreLive } from "./process-store.ts";
import { SqliteProjectStoreLive } from "./project-store.ts";
import { SqliteUsageStoreLive } from "./usage-store.ts";

const CACHE_KIB = 16 * 1024;

const PRAGMAS = ["synchronous = NORMAL", "temp_store = MEMORY", `cache_size = -${CACHE_KIB}`];

const SqliteTuningLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* Effect.forEach(PRAGMAS, (pragma) => sql.unsafe(`PRAGMA ${pragma}`), { discard: true });
  }),
);

export const SqliteLive = (filename: string) => {
  const client = SqliteClient.layer({ filename });
  const migrator = SqliteMigrator.layer({ loader: migrations });
  return Layer.mergeAll(
    SqliteProcessStoreLive,
    SqliteGenerationStoreLive,
    SqliteProjectStoreLive,
    SqliteChatStoreLive,
    SqliteCleanupStoreLive,
    SqliteFavoriteStoreLive,
    SqliteFactStoreLive,
    SqliteEntryStoreLive,
    SqliteCheckpointStoreLive,
    SqliteHeldWorkStoreLive,
    SqliteIgnoreStoreLive,
    SqliteLinkUpdateStoreLive,
    SqliteAgentAccessStoreLive,
    SqliteChatNamingStoreLive,
    SqliteMessageSuggestionsStoreLive,
    SqliteAuditLogLive,
    SqliteUsageStoreLive,
    SqliteCopyPullRequestStoreLive,
    SqliteDatabaseMeterLive,
    SqliteNotesFolderStoreLive,
  ).pipe(Layer.provide(Layer.merge(SqliteTuningLive, migrator)), Layer.provide(client));
};
