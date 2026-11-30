import { useStore } from "@starlight/store";
import { Interface } from "@starlight/ui";
import { createRootRouteWithContext, Outlet, useMatch } from "@tanstack/react-router";
import { useEffect } from "react";
import { useNamingFailureToast } from "#renderer/features/agent/use-naming-failure-toast.ts";
import { CommandPalette } from "#renderer/features/command-palette/command-palette.tsx";
import {
  colorScheme,
  cursor,
  useChatAppearance,
  useInterfaceZoom,
  useNativeColorScheme,
} from "#renderer/features/settings/appearance.ts";
import { toastLinkUpdate } from "#renderer/features/references/toast-link-update.ts";
import { useUpdateMessage } from "#renderer/features/updates/installed-update.ts";
import { RestartDialog } from "#renderer/features/updates/restart-dialog.tsx";
import { useDepartureToast } from "#renderer/features/updates/use-departure-toast.tsx";
import { useSettingsShortcut } from "#renderer/features/settings/use-settings-shortcut.ts";
import { useHiddenFilesToggle } from "#renderer/features/files/hidden-files.ts";
import { AppShell } from "#renderer/features/app/app-shell.tsx";
import { useUnloadGuard } from "#renderer/features/files/use-unload-guard.ts";
import { usePromptGuard } from "#renderer/features/shell/use-prompt-guard.ts";
import { type RouterContext, useStarlight } from "#renderer/lib/context.ts";
import { useWindowReady } from "#renderer/lib/use-window-ready.ts";

const Root = () => {
  const { subscriptions } = useStarlight();
  const onWelcome = useMatch({ from: "/", shouldThrow: false, select: ({ status }) => status !== "error" });
  useEffect(() => subscriptions.agentUsage(), [subscriptions]);
  useEffect(() => subscriptions.linkUpdates(toastLinkUpdate), [subscriptions]);
  useEffect(() => subscriptions.chats(), [subscriptions]);
  useEffect(() => subscriptions.pullRequests(), [subscriptions]);
  useInterfaceZoom();
  useNativeColorScheme();
  useChatAppearance();
  useWindowReady();
  useHiddenFilesToggle();
  usePromptGuard();
  useUnloadGuard();
  useSettingsShortcut();
  useUpdateMessage();
  useDepartureToast();
  useNamingFailureToast();
  return (
    <Interface.Root colorScheme={useStore(colorScheme)} pointerCursors={useStore(cursor) === "pointer"}>
      {onWelcome ? (
        <Outlet />
      ) : (
        <AppShell>
          <Outlet />
        </AppShell>
      )}
      <CommandPalette />
      <RestartDialog />
    </Interface.Root>
  );
};

export const Route = createRootRouteWithContext<RouterContext>()({
  component: Root,
});
