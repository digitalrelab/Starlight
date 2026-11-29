import { type Entry, stableKey } from "@starlight/client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileBytes } from "./file-bytes.ts";

export const useFileSession = (projectId: string, entry: Entry) => {
  const { sessions, queryClient } = useStarlight();
  const [session] = useState(() =>
    sessions.open(stableKey(entry), {
      projectId,
      load: (target) => queryClient.query(fileBytes(target)),
    }),
  );
  useEffect(() => session.follow(entry.ref), [session, entry.ref]);
  useEffect(() => () => session.flush(), [session]);
  return { session, ...useSyncExternalStore(session.subscribe, session.getSnapshot) };
};
