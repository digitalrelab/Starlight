import { createClient, createQueryOptions } from "@starlight/client";
import { focusManager, QueryClient } from "@tanstack/react-query";
import { createHashHistory, createRouter, Navigate, type ParsedLocation } from "@tanstack/react-router";
import { portSources } from "./lib/ports.ts";
import { forgetPage, rememberPage } from "./features/projects/project-memory.ts";
import { PageError } from "./features/shell/page-error.tsx";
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
  defaultErrorComponent: PageError,
  defaultOnCatch: () => forgetShownPage(),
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

const loaded = ({ status }: { readonly status: string }) => status === "success";

let shownPage: ParsedLocation | undefined;

router.subscribe("onLoad", ({ toLocation }) => {
  shownPage = toLocation;
  if (!router.state.matches.every(loaded)) return;
  lastLocation.set(toLocation.href);
  const projectId = resolvedProject();
  if (projectId !== null) rememberPage(projectId, toLocation);
});

const forgetShownPage = () => {
  const layouts = router.state.matches.slice(0, -1);
  if (!shownPage || !layouts.every(loaded)) return;
  if (lastLocation.get() === shownPage.href) lastLocation.set("/");
  forgetPage(resolvedProject(), shownPage);
};

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
  interface HistoryState {
    readonly fromDirectory?: boolean;
    readonly composing?: string;
  }
}
