import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-node";
import { Layer } from "effect";
import { SqliteAgentAccessStoreLive } from "./agent-access-store.ts";
import { SqliteAuditLogLive } from "./audit-log.ts";
import { SqliteChatStoreLive } from "./chat-store.ts";
import { SqliteChatNamingStoreLive } from "./chat-naming-store.ts";
import { SqliteCheckpointStoreLive } from "./checkpoint-store.ts";
import { SqliteCleanupStoreLive } from "./cleanup-store.ts";
import { SqliteCopyPullRequestStoreLive } from "./copy-pull-request-store.ts";
import { SqliteEntryStoreLive } from "./entry-store.ts";
import { SqliteFavoriteStoreLive } from "./favorite-store.ts";
import { SqliteFactStoreLive } from "./fact-store.ts";
import { SqliteHeldWorkStoreLive } from "./held-work-store.ts";
import { SqliteIgnoreStoreLive } from "./ignore-store.ts";
import { SqliteLinkUpdateStoreLive } from "./link-update-store.ts";
import { migrations } from "./migrations.ts";
import { SqliteNotesFolderStoreLive } from "./notes-folder-store.ts";
import { SqliteProcessStoreLive } from "./process-store.ts";
import { SqliteProjectStoreLive } from "./project-store.ts";
import { SqliteGitSettingStoreLive } from "./git-setting-store.ts";
import { SqliteUsageStoreLive } from "./usage-store.ts";

export const SqliteLive = (filename: string) => {
  const client = SqliteClient.layer({ filename });
  const migrator = SqliteMigrator.layer({ loader: migrations });
  return Layer.mergeAll(
    SqliteProcessStoreLive,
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
    SqliteAuditLogLive,
    SqliteUsageStoreLive,
    SqliteGitSettingStoreLive,
    SqliteCopyPullRequestStoreLive,
    SqliteNotesFolderStoreLive,
  ).pipe(Layer.provide(migrator), Layer.provide(client));
};
