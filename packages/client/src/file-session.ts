import {
  entryKey,
  type EntryRef,
  type FileSource,
  type FileVersion,
  VersionConflict,
} from "@starlight/contracts";
import type { StarlightClient } from "./client.ts";
import type { Codec, Decoded } from "./codecs.ts";

const SAVE_DELAY_MS = 500;
const MAX_SAVE_DELAY_MS = 2000;

export type FileSessionStatus = "loading" | "ready" | "conflict" | "failed";

export interface FileDocument<T> {
  readonly value: T;
  readonly revision: number;
  readonly editable: boolean;
}

export interface FileSessionState<T> {
  readonly document: FileDocument<T> | undefined;
  readonly status: FileSessionStatus;
  readonly unsaved: boolean;
}

export interface FileSessionOptions<T> {
  readonly projectId: string;
  readonly codec: Codec<T>;
  readonly load: (source: FileSource) => Promise<Uint8Array>;
  readonly onSaved: (file: EntryRef) => void;
}

export const createFileSession = <T>(
  client: StarlightClient,
  { projectId, codec, load, onSaved }: FileSessionOptions<T>,
) => {
  const listeners = new Set<() => void>();
  let state: FileSessionState<T> = { document: undefined, status: "loading", unsaved: false };
  let file: EntryRef | undefined;
  let disk: FileSource | undefined;
  let base: FileVersion | undefined;
  const superseded = new Set<FileVersion>();
  let decoded: Decoded<T> | undefined;
  let read: (() => T) | undefined;
  let edits = 0;
  let settled = 0;
  let loading: FileSource | undefined;
  let saving = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saveBy: number | undefined;
  let discarded = false;

  const unsaved = () => !discarded && edits !== settled;

  const update = (next: Partial<Omit<FileSessionState<T>, "unsaved">>) => {
    state = { ...state, ...next, unsaved: unsaved() };
    for (const listener of listeners) listener();
  };

  const advance = (version: FileVersion) => {
    if (base !== undefined && base !== version) superseded.add(base);
    base = version;
  };

  const adopt = (source: FileSource, bytes: Uint8Array, remount: boolean) => {
    decoded = codec(bytes);
    advance(source.version);
    const diverged =
      read !== undefined && read() !== decoded.value && decoded.value === state.document?.value;
    read = undefined;
    settled = edits;
    saveBy = undefined;
    const revision = (state.document?.revision ?? 0) + (remount || diverged ? 1 : 0);
    update({
      document: { value: decoded.value, revision, editable: decoded.encode !== undefined },
      status: "ready",
    });
  };

  const reconcile = async (): Promise<void> => {
    const target = disk;
    if (!target || target.version === base || superseded.has(target.version) || loading === target) return;
    if (saving || state.status === "conflict") return;
    if (unsaved()) return update({ status: "conflict" });
    loading = target;
    const bytes = await load(target).catch(() => undefined);
    loading = undefined;
    if (disk !== target || unsaved()) return reconcile();
    if (!bytes) return update({ status: "failed" });
    adopt(target, bytes, false);
  };

  const save = async () => {
    clearTimeout(timer);
    timer = undefined;
    const encode = decoded?.encode;
    const target = file;
    if (saving || state.status === "conflict" || !unsaved()) return;
    if (!read || !encode || !target || base === undefined) return;
    const startedAt = edits;
    saveBy = undefined;
    saving = true;
    try {
      advance(await client.files.write(projectId, target, encode(read()), base));
      onSaved(target);
      settled = startedAt;
      update({ status: "ready" });
      if (unsaved()) schedule();
    } catch (error) {
      if (file === target) update({ status: error instanceof VersionConflict ? "conflict" : "failed" });
      else schedule();
    } finally {
      saving = false;
    }
    await reconcile();
  };

  const schedule = () => {
    const now = performance.now();
    saveBy ??= now + MAX_SAVE_DELAY_MS;
    clearTimeout(timer);
    timer = setTimeout(save, Math.min(SAVE_DELAY_MS, saveBy - now));
  };

  const retry = () => {
    if (!unsaved()) return void reconcile();
    update({ status: "ready" });
    void save();
  };

  const flush = () => {
    if (timer !== undefined) void save();
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
    current: () => (read ? read() : state.document?.value),
    follow: (next: EntryRef) => {
      if (file && entryKey(file) === entryKey(next)) return;
      file = next;
      if (state.status === "failed" || state.status === "conflict") retry();
    },
    receive: (source: FileSource) => {
      if (superseded.has(source.version)) return;
      disk = source;
      void reconcile();
    },
    edit: (reader: () => T) => {
      read = reader;
      edits++;
      if (!state.unsaved) update({});
      schedule();
    },
    flush,
    retry,
    saveNow: () => (state.status === "failed" ? retry() : flush()),
    keepMine: () => {
      if (disk) advance(disk.version);
      update({ status: "ready" });
      void save();
    },
    takeTheirs: async () => {
      const target = disk;
      if (!target) return;
      const bytes = await load(target).catch(() => undefined);
      if (bytes && disk === target) adopt(target, bytes, true);
    },
    discard: () => {
      discarded = true;
      clearTimeout(timer);
      update({});
    },
  };
};

export type FileSession<T> = ReturnType<typeof createFileSession<T>>;
