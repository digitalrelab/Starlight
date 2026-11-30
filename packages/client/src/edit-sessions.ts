import type { EntryRef, FileId } from "@starlight/contracts";
import { createStore, type ReadableStore } from "@starlight/store";
import type { StarlightClient } from "./client.ts";
import { textCodec } from "./codecs.ts";
import { createFileSession, type FileSession, type FileSessionOptions } from "./file-session.ts";

type TextSession = FileSession<string>;

type UnsavedSessions = ReadonlyMap<string, TextSession>;

export const isStuck = (session: TextSession | undefined) => {
  const status = session?.getSnapshot().status;
  return status === "conflict" || status === "failed";
};

type OpenOptions = Omit<FileSessionOptions<string>, "codec" | "onSaved">;

export const createEditSessions = (client: StarlightClient, onSaved: (file: EntryRef) => void) => {
  const store = createStore<UnsavedSessions>(new Map());
  const unsaved: ReadableStore<UnsavedSessions> = store;

  const track = (id: string, session: TextSession) => {
    const isUnsaved = session.getSnapshot().unsaved;
    if (!isUnsaved && store.get().get(id) !== session) return;
    const next = new Map(store.get());
    if (isUnsaved) next.set(id, session);
    else next.delete(id);
    store.set(next);
  };

  return {
    unsaved,
    open: (id: string, options: OpenOptions): TextSession => {
      const held = store.get().get(id);
      if (held) return held;
      const session = createFileSession(client, { ...options, codec: textCodec, onSaved });
      session.subscribe(() => track(id, session));
      return session;
    },
    settle: () => {
      for (const session of store.get().values()) session.saveNow();
      return new Promise<number>((resolve) => {
        const check = () => {
          const held = [...store.get().values()];
          if (!held.every(isStuck)) return;
          unsubscribe();
          resolve(held.length);
        };
        const unsubscribe = store.subscribe(check);
        check();
      });
    },
    discard: (files: ReadonlyArray<FileId>) => {
      const held = store.get();
      for (const file of files) held.get(file)?.discard();
    },
  };
};

export type EditSessions = ReturnType<typeof createEditSessions>;
