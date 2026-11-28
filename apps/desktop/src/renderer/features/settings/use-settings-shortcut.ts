import { useMatch, useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";
import { Channel } from "#shared/channels.ts";
import { commandPalette } from "#renderer/features/navigation/command-palette.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";

export const useSettingsShortcut = () => {
  const navigate = useNavigate();
  const onSettings = useMatch({ from: "/settings", shouldThrow: false, select: () => true }) === true;
  const openSettings = useEffectEvent(() => {
    commandPalette.isOpen.set(false);
    if (!onSettings) void navigate({ to: "/settings" });
  });
  useEffect(() => onMainMessage(Channel.settings, () => openSettings()), []);
};
