import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { Channel } from "#shared/channels.ts";
import { commandPalette } from "#renderer/features/navigation/command-palette.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";

export const useSettingsShortcut = () => {
  const router = useRouter();
  useEffect(
    () =>
      onMainMessage(Channel.settings, () => {
        commandPalette.isOpen.set(false);
        const [destination] = router.getMatchedRoutes(router.latestLocation.pathname);
        if (!destination.some(({ id }) => id === "/settings")) void router.navigate({ to: "/settings" });
      }),
    [router],
  );
};
