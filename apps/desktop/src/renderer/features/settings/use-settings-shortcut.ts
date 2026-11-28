import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { Channel } from "#shared/channels.ts";
import { closeLauncher } from "#renderer/features/navigation/launchers.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";

export const useSettingsShortcut = () => {
  const router = useRouter();
  useEffect(
    () =>
      onMainMessage(Channel.settings, () => {
        closeLauncher();
        const pending = router.state.status === "pending";
        if (router.matchRoute({ to: "/settings" }, { fuzzy: true, pending })) return;
        void router.navigate({ to: "/settings" });
      }),
    [router],
  );
};
