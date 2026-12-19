import type { FileId } from "@starlight/contracts";
import { Effect } from "effect";
import { Migrator, SqlClient, type SqlError } from "effect/sql";
import { BATCH_SIZE } from "./batched.ts";
import { wordsOf } from "./entry-words.ts";
import { sortNameOf } from "./sort-name.ts";
import { insertSwatches } from "./swatches.ts";

export const migrations = Migrator.fromRecord({
  "0001_init": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE workspaces (
        id TEXT PRIMARY KEY,
        root_path TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        opened_at INTEGER NOT NULL
      )
    `;
    yield* sql`
      CREATE TABLE audit_log (
        id INTEGER PRIMARY KEY,
        at INTEGER NOT NULL,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL
      )
    `;
  }),
  "0002_settings": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        value TEXT NOT NULL
      )
    `;
  }),
  "0003_drop_settings": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`DROP TABLE settings`;
  }),
  "0004_mounts": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE workspaces RENAME TO legacy_workspaces`;
    yield* sql`
      CREATE TABLE workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        opened_at INTEGER NOT NULL
      )
    `;
    yield* sql`
      CREATE TABLE mounts (
        workspace_id TEXT NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
        position INTEGER NOT NULL,
        source TEXT NOT NULL,
        root TEXT NOT NULL,
        name TEXT NOT NULL,
        PRIMARY KEY (workspace_id, source, root)
      )
    `;
    yield* sql`INSERT INTO workspaces (id, name, opened_at) SELECT id, name, opened_at FROM legacy_workspaces`;
    yield* sql`
      INSERT INTO mounts (workspace_id, position, source, root, name)
      SELECT id, 0, 'local', root_path, name FROM legacy_workspaces
    `;
    yield* sql`DROP TABLE legacy_workspaces`;
  }),
  "0005_conversations": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE conversations (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        title TEXT NOT NULL,
        session TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `;
    yield* sql`
      CREATE TABLE conversation_messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )
    `;
    yield* sql`CREATE INDEX conversation_messages_by_conversation ON conversation_messages (conversation_id, created_at)`;
  }),
  "0006_facts": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE facts (
        source TEXT NOT NULL,
        entry TEXT NOT NULL,
        fact TEXT NOT NULL,
        parent TEXT NOT NULL,
        size INTEGER NOT NULL,
        modified_at REAL NOT NULL,
        version INTEGER NOT NULL,
        value TEXT,
        PRIMARY KEY (source, entry, fact)
      ) WITHOUT ROWID
    `;
    yield* sql`CREATE INDEX facts_by_parent ON facts (source, fact, parent)`;
  }),
  "0007_conversation_models": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE conversations ADD COLUMN model TEXT`;
    yield* sql`ALTER TABLE conversations ADD COLUMN effort TEXT`;
  }),
  "0008_chats": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE conversations RENAME TO chats`;
    yield* sql`ALTER TABLE conversation_messages RENAME TO chat_messages`;
    yield* sql`ALTER TABLE chat_messages RENAME COLUMN conversation_id TO chat_id`;
    yield* sql`DROP INDEX conversation_messages_by_conversation`;
    yield* sql`CREATE INDEX chat_messages_by_chat ON chat_messages (chat_id, created_at)`;
  }),
  "0009_file_identities": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE file_identities (
        id TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        entry TEXT NOT NULL,
        parent TEXT NOT NULL,
        key TEXT NOT NULL,
        UNIQUE (source, entry)
      )
    `;
    yield* sql`CREATE INDEX file_identities_by_parent ON file_identities (source, parent)`;
    yield* sql`CREATE INDEX file_identities_by_key ON file_identities (source, key)`;
    yield* sql`DROP TABLE facts`;
    yield* sql`
      CREATE TABLE facts (
        file_id TEXT NOT NULL,
        fact TEXT NOT NULL,
        size INTEGER NOT NULL,
        modified_at REAL NOT NULL,
        version INTEGER NOT NULL,
        value TEXT,
        PRIMARY KEY (file_id, fact)
      ) WITHOUT ROWID
    `;
  }),
  "0010_projects": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE workspaces RENAME TO projects`;
    yield* sql`ALTER TABLE projects RENAME COLUMN opened_at TO created_at`;
    yield* sql`ALTER TABLE mounts RENAME COLUMN workspace_id TO project_id`;
  }),
  "0011_project_chats": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chats ADD COLUMN project_id TEXT REFERENCES projects (id) ON DELETE SET NULL`;
    yield* sql`CREATE INDEX chats_by_project ON chats (project_id, updated_at)`;
  }),
  "0012_entries": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE entries (
        source TEXT NOT NULL,
        id TEXT NOT NULL,
        parent TEXT NOT NULL,
        key TEXT NOT NULL,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        size INTEGER NOT NULL,
        created_at REAL NOT NULL,
        modified_at REAL NOT NULL,
        hidden INTEGER NOT NULL,
        file_id TEXT UNIQUE,
        PRIMARY KEY (source, id)
      )
    `;
    yield* sql`CREATE INDEX entries_by_parent ON entries (source, parent)`;
    yield* sql`CREATE INDEX entries_by_key ON entries (source, key) WHERE file_id IS NOT NULL`;
    yield* sql`
      INSERT INTO entries (source, id, parent, key, name, kind, size, created_at, modified_at, hidden, file_id)
      SELECT source, entry, parent, key, '', 'file', -1, -1, -1, 0, id FROM file_identities
    `;
    yield* sql`DROP TABLE file_identities`;
  }),
  "0013_entry_search": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE entries ADD COLUMN concealed INTEGER NOT NULL DEFAULT 0`;
    yield* sql`
      WITH RECURSIVE below (source, id) AS (
        SELECT source, id FROM entries WHERE hidden = 1
        UNION
        SELECT entries.source, entries.id FROM entries JOIN below ON entries.source = below.source AND entries.parent = below.id
      )
      UPDATE entries SET concealed = 1 WHERE (source, id) IN (SELECT source, id FROM below)
    `;
    yield* sql`ALTER TABLE entries ADD COLUMN words TEXT NOT NULL DEFAULT ''`;
    const named = yield* sql<{
      readonly rowid: number;
      readonly name: string;
    }>`SELECT rowid, name FROM entries`;
    yield* Effect.forEach(
      named,
      ({ rowid, name }) => sql`UPDATE entries SET words = ${wordsOf(name)} WHERE rowid = ${rowid}`,
      { discard: true },
    );
    yield* sql`CREATE INDEX entries_by_words ON entries (words)`;
    yield* sql`
      CREATE VIRTUAL TABLE entry_words USING fts5 (words, content = 'entries', content_rowid = 'rowid', tokenize = 'trigram')
    `;
    yield* sql`INSERT INTO entry_words (entry_words) VALUES ('rebuild')`;
    yield* sql`
      CREATE TRIGGER entries_inserted AFTER INSERT ON entries BEGIN
        INSERT INTO entry_words (rowid, words) VALUES (new.rowid, new.words);
      END
    `;
    yield* sql`
      CREATE TRIGGER entries_deleted AFTER DELETE ON entries BEGIN
        INSERT INTO entry_words (entry_words, rowid, words) VALUES ('delete', old.rowid, old.words);
      END
    `;
    yield* sql`
      CREATE TRIGGER entries_renamed AFTER UPDATE OF words ON entries WHEN old.words IS NOT new.words BEGIN
        INSERT INTO entry_words (entry_words, rowid, words) VALUES ('delete', old.rowid, old.words);
        INSERT INTO entry_words (rowid, words) VALUES (new.rowid, new.words);
      END
    `;
  }),
  "0014_ignore_patterns": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`;
    yield* sql`ALTER TABLE entries ADD COLUMN ignored INTEGER NOT NULL DEFAULT 0`;
  }),
  "0015_usage_samples": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE usage_samples (
        at INTEGER NOT NULL,
        provider TEXT NOT NULL,
        label TEXT NOT NULL,
        used_percent REAL NOT NULL,
        resets_at INTEGER NOT NULL,
        duration_ms INTEGER NOT NULL
      )
    `;
    yield* sql`CREATE INDEX usage_samples_by_window ON usage_samples (resets_at, provider, label, at)`;
    yield* sql`CREATE INDEX usage_samples_by_age ON usage_samples (at)`;
  }),
  "0016_checkpoints": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE checkpoints (
        source TEXT NOT NULL,
        root TEXT NOT NULL,
        token TEXT NOT NULL,
        patterns TEXT NOT NULL,
        PRIMARY KEY (source, root)
      )
    `;
  }),
  "0017_cataloged": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE entries ADD COLUMN cataloged INTEGER NOT NULL DEFAULT 0`;
    yield* sql`
      CREATE INDEX entries_by_catalog ON entries (source, cataloged, parent, id)
      WHERE kind = 'file' AND ignored = 0 AND concealed = 0
    `;
  }),
  "0018_unique_mount_names": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const mounts = yield* sql<{
      readonly project_id: string;
      readonly source: string;
      readonly root: string;
      readonly name: string;
    }>`SELECT project_id, source, root, name FROM mounts ORDER BY project_id, position`;
    for (const group of Map.groupBy(mounts, (mount) => mount.project_id).values()) {
      const taken = new Set<string>();
      const duplicates = group.filter((mount) => {
        if (taken.has(mount.name)) return true;
        taken.add(mount.name);
        return false;
      });
      for (const mount of duplicates) {
        let copy = 2;
        while (taken.has(`${mount.name} ${copy}`)) copy += 1;
        const name = `${mount.name} ${copy}`;
        taken.add(name);
        yield* sql`
          UPDATE mounts SET name = ${name}
          WHERE project_id = ${mount.project_id} AND source = ${mount.source} AND root = ${mount.root}
        `;
      }
    }
    yield* sql`CREATE UNIQUE INDEX mounts_by_name ON mounts (project_id, name)`;
  }),
  "0019_message_parts": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chat_messages ADD COLUMN parts TEXT NOT NULL DEFAULT '[]'`;
    yield* sql`
      UPDATE chat_messages SET parts = json_array(json_object('_tag', 'Text', 'text', text)) WHERE text != ''
    `;
    yield* sql`ALTER TABLE chat_messages DROP COLUMN text`;
  }),
  "0020_swatches": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE swatches (
        file_id TEXT NOT NULL,
        color TEXT NOT NULL,
        share REAL NOT NULL,
        family TEXT NOT NULL,
        l REAL NOT NULL,
        a REAL NOT NULL,
        b REAL NOT NULL
      )
    `;
    yield* sql`CREATE INDEX swatches_by_file ON swatches (file_id)`;
    yield* sql`CREATE INDEX swatches_by_family ON swatches (family)`;
    yield* sql`CREATE INDEX swatches_by_lightness ON swatches (l)`;
    const backfill = (after: string): Effect.Effect<void, SqlError.SqlError> =>
      Effect.flatMap(
        sql<{ readonly file_id: FileId; readonly value: string }>`
          SELECT file_id, value FROM facts
          WHERE fact = 'palette' AND value IS NOT NULL AND file_id > ${after}
          ORDER BY file_id
          LIMIT ${BATCH_SIZE}
        `,
        (palettes) => {
          const last = palettes.at(-1);
          if (!last) return Effect.void;
          return insertSwatches(
            sql,
            palettes.map(({ file_id, value }) => ({ fileId: file_id, value })),
          ).pipe(Effect.andThen(backfill(last.file_id)));
        },
      );
    yield* backfill("");
  }),
  "0021_project_icons": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE projects ADD COLUMN icon TEXT`;
  }),
  "0022_unfinished_replies": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chat_messages ADD COLUMN unfinished INTEGER NOT NULL DEFAULT 0`;
    yield* sql`CREATE INDEX chat_messages_by_unfinished ON chat_messages (id) WHERE unfinished = 1`;
  }),
  "0023_favorites": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE favorites (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        position INTEGER NOT NULL,
        chat_id TEXT REFERENCES chats (id) ON DELETE CASCADE,
        source TEXT,
        entry TEXT,
        key TEXT,
        kind TEXT,
        UNIQUE (project_id, chat_id),
        UNIQUE (project_id, source, entry),
        CHECK (
          (chat_id IS NOT NULL AND source IS NULL AND entry IS NULL AND key IS NULL AND kind IS NULL)
          OR (chat_id IS NULL AND source IS NOT NULL AND entry IS NOT NULL AND key IS NOT NULL AND kind IS NOT NULL)
        )
      )
    `;
  }),
  "0024_favorite_identities": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE favorites ADD COLUMN created_at REAL`;
    yield* sql`
      UPDATE favorites SET created_at = coalesce(
        (
          SELECT entries.created_at FROM entries
          WHERE entries.source = favorites.source AND entries.id = favorites.entry AND entries.key = favorites.key
        ),
        0
      )
      WHERE entry IS NOT NULL
    `;
    yield* sql`DROP INDEX entries_by_key`;
    yield* sql`CREATE INDEX entries_by_key ON entries (source, key)`;
  }),
  "0025_search_filters": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      ALTER TABLE entries ADD COLUMN extension TEXT GENERATED ALWAYS AS (
        CASE
          WHEN instr(substr(name, 2), '.') > 0 THEN lower(replace(name, rtrim(name, replace(name, '.', '')), ''))
          ELSE ''
        END
      ) VIRTUAL
    `;
    yield* sql`CREATE INDEX entries_by_extension ON entries (extension, modified_at)`;
    yield* sql`CREATE INDEX entries_by_modified ON entries (modified_at)`;
    yield* sql`CREATE INDEX folders_by_parent ON entries (source, parent, id) WHERE kind = 'directory'`;
    yield* sql`
      CREATE TABLE properties (
        file_id TEXT NOT NULL,
        fact TEXT NOT NULL,
        key TEXT NOT NULL,
        value NOT NULL,
        PRIMARY KEY (file_id, fact, key)
      ) WITHOUT ROWID
    `;
    yield* sql`
      INSERT INTO properties (file_id, fact, key, value)
      SELECT
        file_id,
        fact,
        CASE fact WHEN 'dimensions' THEN found.key WHEN 'duration' THEN fact ELSE found.value ->> 'key' END,
        CASE fact WHEN 'traits' THEN found.value ->> 'value' ELSE found.value END
      FROM facts, json_each(facts.value) AS found
      WHERE fact IN ('dimensions', 'duration', 'traits') AND found.value IS NOT NULL
    `;
    yield* sql`CREATE INDEX properties_by_value ON properties (key, value)`;
  }),
  "0026_trusted_repositories": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`CREATE TABLE trusted_repositories (id TEXT PRIMARY KEY) WITHOUT ROWID`;
  }),
  "0027_property_keys": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE properties RENAME TO previous_properties`;
    yield* sql`
      CREATE TABLE properties (
        file_id TEXT NOT NULL,
        fact TEXT NOT NULL,
        key TEXT NOT NULL,
        value NOT NULL,
        PRIMARY KEY (file_id, fact, key, value)
      ) WITHOUT ROWID
    `;
    yield* sql`
      INSERT INTO properties (file_id, fact, key, value)
      SELECT file_id, fact, CASE fact WHEN 'traits' THEN 'pixels.' ELSE 'media.' END || key, value
      FROM previous_properties
    `;
    yield* sql`DROP TABLE previous_properties`;
    yield* sql`CREATE INDEX properties_by_value ON properties (key, value)`;
    yield* sql`
      UPDATE facts SET value = (
        SELECT json_group_array(
          json_object(
            'key', (trait.value ->> 'namespace') || '.' || (trait.value ->> 'key'),
            'value', json(trait.value -> 'value')
          )
        )
        FROM json_each(facts.value) AS trait
      )
      WHERE fact = 'traits' AND value IS NOT NULL
    `;
  }),
  "0028_trusted_repository_locations": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`DROP TABLE trusted_repositories`;
    yield* sql`
      CREATE TABLE trusted_repositories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        source TEXT NOT NULL,
        root TEXT NOT NULL
      ) WITHOUT ROWID
    `;
  }),
  "0029_former_paths": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE former_paths (
        source TEXT NOT NULL,
        id TEXT NOT NULL,
        file_id TEXT NOT NULL,
        created_at REAL NOT NULL,
        PRIMARY KEY (source, id)
      ) WITHOUT ROWID
    `;
    yield* sql`CREATE INDEX former_paths_by_file ON former_paths (file_id)`;
  }),
  "0030_chat_status": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chats ADD COLUMN status TEXT NOT NULL DEFAULT 'idle'`;
    yield* sql`DROP INDEX chats_by_project`;
    yield* sql`CREATE INDEX chats_by_project ON chats (project_id, created_at)`;
  }),
  "0031_sort_names": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE entries ADD COLUMN sort_name TEXT NOT NULL DEFAULT ''`;
    const backfill = (after: number): Effect.Effect<void, SqlError.SqlError> =>
      Effect.flatMap(
        sql<{ readonly row: number; readonly name: string }>`
          SELECT rowid AS row, name FROM entries WHERE rowid > ${after} ORDER BY rowid LIMIT ${BATCH_SIZE}
        `,
        (entries) => {
          const last = entries.at(-1);
          if (!last) return Effect.void;
          const named = entries.map(({ row, name }) => ({ row, name: sortNameOf(name) }));
          return sql`
            UPDATE entries SET sort_name = named.value ->> 'name'
            FROM json_each(${JSON.stringify(named)}) AS named
            WHERE entries.rowid = named.value ->> 'row'
          `.pipe(Effect.andThen(backfill(last.row)));
        },
      );
    yield* backfill(0);
    yield* sql`CREATE INDEX entries_by_name ON entries (sort_name)`;
    yield* sql`CREATE INDEX entries_by_size ON entries (size)`;
  }),
  "0032_chat_repositories": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE chat_repositories (
        chat_id TEXT NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
        repository_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        source TEXT NOT NULL,
        folder TEXT NOT NULL,
        PRIMARY KEY (chat_id, repository_id)
      ) WITHOUT ROWID
    `;
  }),
  "0033_allowed_git_settings": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`DROP TABLE trusted_repositories`;
    yield* sql`
      CREATE TABLE allowed_git_settings (
        repository_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        PRIMARY KEY (repository_id, key, value)
      ) WITHOUT ROWID
    `;
  }),
  "0034_thumbnails": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      INSERT INTO facts (file_id, fact, size, modified_at, version, value)
      SELECT file_id, 'thumbnail', size, modified_at, 1, value FROM facts
      WHERE fact = 'dimensions' AND version = 3
    `;
    const withoutDimensions = sql`
      fact = 'dimensions' AND file_id IN (
        SELECT file_id FROM entries
        WHERE extension IN ('aac', 'aif', 'aiff', 'flac', 'm4a', 'mp3', 'oga', 'ogg', 'opus', 'pdf', 'wav', 'wma')
      )
    `;
    yield* sql`DELETE FROM facts WHERE ${withoutDimensions}`;
    yield* sql`DELETE FROM properties WHERE ${withoutDimensions}`;
  }),
  "0035_cleanups": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE cleanups (
        kind TEXT NOT NULL,
        target TEXT NOT NULL,
        PRIMARY KEY (kind, target)
      ) WITHOUT ROWID
    `;
    yield* sql`
      CREATE TRIGGER chats_deleted AFTER DELETE ON chats BEGIN
        INSERT INTO cleanups (kind, target) VALUES ('chat-images', old.id)
        ON CONFLICT DO NOTHING;
        INSERT INTO cleanups (kind, target)
        SELECT old.provider || '-session', old.session WHERE old.session IS NOT NULL
        ON CONFLICT DO NOTHING;
      END
    `;
  }),
  "0036_delete_chats_without_projects": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`DELETE FROM chats WHERE project_id IS NULL`;
  }),
  "0037_drop_chat_repositories": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`DROP TABLE chat_repositories`;
  }),
  "0038_chat_edits": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE chat_edits (
        id INTEGER PRIMARY KEY,
        chat_id TEXT NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
        message_id TEXT NOT NULL,
        source TEXT NOT NULL,
        entry TEXT NOT NULL,
        hunks TEXT NOT NULL
      )
    `;
    yield* sql`CREATE INDEX chat_edits_by_file ON chat_edits (chat_id, message_id, source, entry)`;
  }),
  "0039_link_updates": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE link_moves (
        position INTEGER PRIMARY KEY,
        source TEXT NOT NULL,
        from_entry TEXT NOT NULL,
        to_entry TEXT NOT NULL,
        actor TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0
      )
    `;
    yield* sql`
      CREATE TABLE link_writes (
        source TEXT NOT NULL,
        key TEXT NOT NULL,
        version TEXT NOT NULL,
        PRIMARY KEY (source, key)
      ) WITHOUT ROWID
    `;
  }),
  "0040_worktrees": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE worktrees (
        project_id TEXT PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
        source TEXT NOT NULL,
        repository TEXT NOT NULL,
        folder TEXT NOT NULL,
        branch TEXT NOT NULL,
        start TEXT NOT NULL
      ) WITHOUT ROWID
    `;
    yield* sql`ALTER TABLE chats ADD COLUMN worktree_id TEXT REFERENCES worktrees (project_id)`;
    yield* sql`
      CREATE TRIGGER worktree_chats_deleted AFTER DELETE ON chats WHEN old.worktree_id IS NOT NULL BEGIN
        DELETE FROM projects WHERE id = old.worktree_id;
      END
    `;
  }),
  "0041_pending_copies": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chats ADD COLUMN worktree_base TEXT`;
  }),
  "0042_queued_messages": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE queued_messages (
        position INTEGER PRIMARY KEY,
        id TEXT NOT NULL UNIQUE,
        chat_id TEXT NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
        text TEXT NOT NULL,
        model TEXT NOT NULL,
        actor TEXT NOT NULL
      )
    `;
    yield* sql`CREATE INDEX queued_messages_by_chat ON queued_messages (chat_id)`;
  }),
  "0043_queued_message_parts": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE queued_messages ADD COLUMN parts TEXT NOT NULL DEFAULT '[]'`;
    yield* sql`UPDATE queued_messages SET parts = json_array(json_object('_tag', 'Text', 'text', text))`;
    yield* sql`ALTER TABLE queued_messages DROP COLUMN text`;
  }),
  "0044_running_processes": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE running_processes (
        id TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        name TEXT NOT NULL
      ) WITHOUT ROWID
    `;
    yield* sql`CREATE INDEX running_processes_by_chat ON running_processes (chat_id)`;
  }),
  "0045_worktree_bases": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE worktrees ADD COLUMN base TEXT`;
  }),
  "0046_merged_pull_requests": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE merged_pull_requests (
        worktree_id TEXT NOT NULL REFERENCES worktrees (project_id) ON DELETE CASCADE,
        number INTEGER NOT NULL,
        branch TEXT NOT NULL,
        target TEXT NOT NULL,
        commits TEXT NOT NULL,
        PRIMARY KEY (worktree_id, number)
      ) WITHOUT ROWID
    `;
  }),
  "0047_worktree_pull_requests": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE merged_pull_requests RENAME TO worktree_pull_requests`;
    yield* sql`ALTER TABLE worktree_pull_requests ADD COLUMN state TEXT NOT NULL DEFAULT 'merged'`;
  }),
  "0048_notes_folders": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE notes_folders (
        project_id TEXT PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
        source TEXT NOT NULL,
        entry TEXT NOT NULL
      ) WITHOUT ROWID
    `;
  }),
  "0049_pull_request_merge_bases": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE worktree_pull_requests ADD COLUMN merge_base TEXT`;
  }),
  "0050_rewinds": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chats ADD COLUMN pending_rewind TEXT`;
    yield* sql`
      CREATE TABLE chat_turns (
        position INTEGER PRIMARY KEY,
        id TEXT NOT NULL UNIQUE,
        chat_id TEXT NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
        message_id TEXT UNIQUE
      )
    `;
    yield* sql`CREATE INDEX chat_turns_by_chat ON chat_turns (chat_id)`;
    yield* sql`DROP TABLE running_processes`;
    yield* sql`
      CREATE TABLE running_processes (
        id TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        name TEXT NOT NULL,
        started_at INTEGER NOT NULL
      ) WITHOUT ROWID
    `;
    yield* sql`CREATE INDEX running_processes_by_chat ON running_processes (chat_id)`;
  }),
  "0051_chat_context": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chats ADD COLUMN context TEXT`;
  }),
  "0052_unreported_merges": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE worktree_pull_requests ADD COLUMN unreported_merge TEXT`;
  }),
  "0053_turn_timing": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chat_messages ADD COLUMN started_at INTEGER`;
    yield* sql`ALTER TABLE chat_messages ADD COLUMN turn_timing TEXT`;
  }),
  "0054_project_folders": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const conflicts = yield* sql<{ readonly name: string }>`
      SELECT name FROM projects
      WHERE (SELECT count(*) FROM mounts WHERE project_id = projects.id) != 1
        OR id IN (
          SELECT project_id FROM mounts JOIN (
            SELECT source, root FROM mounts GROUP BY source, root HAVING count(*) > 1
          ) USING (source, root)
        )
      ORDER BY name
    `;
    if (conflicts.length > 0) {
      const names = conflicts.map(({ name }) => `“${name}”`).join(", ");
      return yield* Effect.fail(
        new Error(`Each project needs exactly one folder that no other project uses. Check ${names}.`),
      );
    }
    yield* sql`
      CREATE TABLE project_folders (
        project_id TEXT PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
        source TEXT NOT NULL,
        entry TEXT NOT NULL,
        name TEXT NOT NULL,
        UNIQUE (source, entry)
      ) WITHOUT ROWID
    `;
    yield* sql`
      INSERT INTO project_folders (project_id, source, entry, name)
      SELECT project_id, source, root, name FROM mounts
    `;
    yield* sql`DROP TABLE mounts`;
  }),
  "0055_done_chats": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chats ADD COLUMN unread INTEGER NOT NULL DEFAULT 0`;
    yield* sql`
      UPDATE chats
      SET unread = status <> 'idle',
        status = CASE status WHEN 'idle' THEN 'done' WHEN 'unread' THEN 'idle' ELSE status END
    `;
  }),
  "0056_folded_words": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const refold = (after: number): Effect.Effect<void, SqlError.SqlError> =>
      Effect.flatMap(
        sql<{ readonly row: number; readonly name: string }>`
          SELECT rowid AS row, name FROM entries
          WHERE rowid > ${after} AND name GLOB '*[^ -~]*'
          ORDER BY rowid
          LIMIT ${BATCH_SIZE}
        `,
        (entries) => {
          const last = entries.at(-1);
          if (!last) return Effect.void;
          const named = entries.map(({ row, name }) => ({ row, words: wordsOf(name) }));
          return sql`
            UPDATE entries SET words = named.value ->> 'words'
            FROM json_each(${JSON.stringify(named)}) AS named
            WHERE entries.rowid = named.value ->> 'row'
          `.pipe(Effect.andThen(refold(last.row)));
        },
      );
    yield* refold(0);
  }),
  "0057_remove_allowed_git_settings": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`DROP TABLE allowed_git_settings`;
  }),
  "0058_remove_done_chats": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`UPDATE chats SET status = 'idle' WHERE status = 'done'`;
  }),
  "0059_remove_unlinked_copies": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      DELETE FROM projects
      WHERE id IN (SELECT project_id FROM worktrees)
        AND NOT EXISTS (
          SELECT 1 FROM chats WHERE chats.worktree_id = projects.id OR chats.project_id = projects.id
        )
    `;
  }),
  "0060_remove_unstarted_usage_windows": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`DELETE FROM usage_samples WHERE resets_at - duration_ms > at - 60000`;
  }),
  "0061_folders_by_id": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`DROP INDEX folders_by_parent`;
    yield* sql`CREATE INDEX folders_by_id ON entries (source, id) WHERE kind = 'directory'`;
  }),
  "0062_generations": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE generations (
        id TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
        server TEXT NOT NULL,
        kind TEXT NOT NULL,
        task TEXT NOT NULL,
        started_at INTEGER NOT NULL
      ) WITHOUT ROWID
    `;
  }),
  "0063_chat_history_revision": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE chats ADD COLUMN history_revision INTEGER NOT NULL DEFAULT 0`;
  }),
});
