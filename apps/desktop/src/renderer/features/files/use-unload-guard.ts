import { ADDING_FILES } from "@starlight/client";
import { useEffect } from "react";
import { Channel } from "#shared/channels.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";

export const useUnloadGuard = () => {
  const { sessions, queryClient } = useStarlight();
  useEffect(() => {
    const keepUnfinished = (event: BeforeUnloadEvent) => {
      const adding = queryClient.isMutating({ mutationKey: ADDING_FILES });
      if (sessions.unsaved.get().size > 0 || adding > 0) event.preventDefault();
    };
    window.addEventListener("beforeunload", keepUnfinished);
    return () => window.removeEventListener("beforeunload", keepUnfinished);
  }, [sessions, queryClient]);
  useEffect(
    () =>
      onMainMessage(Channel.settleEdits, () => {
        void sessions.settle().then((stuck) => {
          const adding = queryClient.isMutating({ mutationKey: ADDING_FILES });
          window.postMessage({ type: Channel.editsSettled, stuck, adding }, "*");
        });
      }),
    [sessions, queryClient],
  );
};
