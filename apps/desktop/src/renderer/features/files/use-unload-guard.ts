import { useEffect } from "react";
import { Channel } from "#shared/channels.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";

export const useUnloadGuard = () => {
  const { sessions } = useStarlight();
  useEffect(() => {
    const keepUnsaved = (event: BeforeUnloadEvent) => {
      if (sessions.unsaved.get().size > 0) event.preventDefault();
    };
    window.addEventListener("beforeunload", keepUnsaved);
    return () => window.removeEventListener("beforeunload", keepUnsaved);
  }, [sessions]);
  useEffect(
    () =>
      onMainMessage(Channel.settleEdits, () => {
        void sessions
          .settle()
          .then((stuck) => window.postMessage({ type: Channel.editsSettled, stuck }, "*"));
      }),
    [sessions],
  );
};
