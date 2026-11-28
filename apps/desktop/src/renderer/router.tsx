import { createClient, createQueryOptions } from "@starlight/client";
import { focusManager, QueryClient } from "@tanstack/react-query";
import { createHashHistory, createRouter, Navigate } from "@tanstack/react-router";
import { portSources } from "./lib/ports.ts";
import { toDirectory } from "./features/browser/directory-search.ts";
import { rememberDirectory, rememberLocation } from "./features/projects/project-memory.ts";
import { anyString, defineStored } from "./lib/storage.ts";
import { routeTree } from "./routeTree.gen.ts";

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: false } },
});

const FOCUS_EVENTS = ["focus", "visibilitychange"] as const;

focusManager.setEventListener((onFocus) => {
  const listener = () => onFocus();
  for (const event of FOCUS_EVENTS) window.addEventListener(event, listener);
  return () => {
    for (const event of FOCUS_EVENTS) window.removeEventListener(event, listener);
  };
});

const client = createClient(portSources);
const context = { ...createQueryOptions(client, queryClient), queryClient };

void queryClient.prefetchQuery(context.queries.agentProviders());

const lastLocation = defineStored("last-location", anyString, "/");
if (!window.location.hash) history.replaceState(null, "", `#${lastLocation.get()}`);

export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  context,
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  defaultNotFoundComponent: () => <Navigate to="/" replace />,
});

const resolvedProject = () => {
  const { matches } = router.state;
  if (!matches.some(({ routeId }) => routeId === "/_app")) return null;
  const params: { readonly projectId?: string; readonly chatId?: string } = matches.at(-1)?.params ?? {};
  const { projectId, chatId } = params;
  if (projectId !== undefined) return projectId;
  if (chatId === undefined) return null;
  return queryClient.getQueryData(context.queries.chat(chatId).queryKey)?.chat.projectId ?? null;
};

const browsedDirectory = () => {
  for (const match of router.state.matches) {
    if (match.routeId === "/_app/p/$projectId/") return toDirectory(match.search);
  }
  return null;
};

router.subscribe("onResolved", ({ toLocation }) => {
  lastLocation.set(toLocation.href);
  const projectId = resolvedProject();
  if (projectId === null) return;
  rememberLocation(projectId, toLocation.href);
  const directory = browsedDirectory();
  if (directory) rememberDirectory(projectId, directory);
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
  interface HistoryState {
    readonly fromDirectory?: boolean;
    readonly composing?: string | undefined;
  }
}
