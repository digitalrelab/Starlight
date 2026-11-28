import type { EntryRef } from "@starlight/contracts";
import { createStore, type ReadableStore } from "@starlight/store";
import type { StarlightClient } from "./client.ts";
import { textCodec } from "./codecs.ts";
import { createFileSession, type FileSession, type FileSessionOptions } from "./file-session.ts";

export type TextSession = FileSession<string>;

type UnsavedSessions = ReadonlyMap<string, TextSession>;

const isStuck = (session: TextSession) => {
  const { status } = session.getSnapshot();
  return status === "conflict" || status === "failed";
};

type OpenOptions = Omit<FileSessionOptions<string>, "codec" | "onSaved">;

export const createEditSessions = (
  client: StarlightClient,
  onSaved: (projectId: string, file: EntryRef) => void,
) => {
  const store = createStore<UnsavedSessions>(new Map());
  const unsaved: ReadableStore<UnsavedSessions> = store;

  const track = (id: string, session: TextSession) => {
    const isHeld = store.get().get(id) === session;
    const isUnsaved = session.getSnapshot().unsaved;
    if (!isHeld && !isUnsaved) return;
    const next = new Map(store.get());
    if (isUnsaved) next.set(id, session);
    else next.delete(id);
    store.set(next);
  };

  const countStuck = () => [...store.get().values()].filter(isStuck).length;

  return {
    unsaved,
    isStuck: (id: string) => {
      const session = store.get().get(id);
      return session !== undefined && isStuck(session);
    },
    open: (id: string, options: OpenOptions): TextSession => {
      const held = store.get().get(id);
      if (held) return held;
      const session = createFileSession(client, {
        ...options,
        codec: textCodec,
        onSaved: (file) => onSaved(options.projectId, file),
      });
      session.subscribe(() => track(id, session));
      return session;
    },
    settle: () => {
      for (const session of store.get().values()) {
        if (session.getSnapshot().status === "failed") session.retry();
        else session.flush();
      }
      return new Promise<number>((resolve) => {
        const check = () => {
          if (countStuck() < store.get().size) return;
          unsubscribe();
          resolve(countStuck());
        };
        const unsubscribe = store.subscribe(check);
        check();
      });
    },
  };
};

export type EditSessions = ReturnType<typeof createEditSessions>;
