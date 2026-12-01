import { createClient, createQueryOptions, type EntryRef } from "@starlight/client";
import { toastFailure } from "@starlight/ui";
import { focusManager, MutationCache, QueryClient } from "@tanstack/react-query";
import { createHashHistory, createRouter, type ParsedLocation } from "@tanstack/react-router";
import { portSources } from "./lib/ports.ts";
import { enterChat } from "./features/agent/recent-chats.ts";
import { enterProject, forgetLocation, rememberLocation } from "./features/projects/project-memory.ts";
import { overPage, pageHref } from "./features/navigation/opened-item.ts";
import { PageError } from "./features/shell/page-error.tsx";
import { anyString, defineStored } from "./lib/storage.ts";
import { routeTree } from "./routeTree.gen.ts";

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, { meta }) => {
      if (meta) toastFailure(meta.failure, error.message);
    },
  }),
  defaultOptions: {
    queries: {
      networkMode: "always",
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: false,
    },
    mutations: { networkMode: "always" },
  },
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
const history = createHashHistory();
if (!window.location.hash) {
  const restored = lastLocation.get();
  const page = pageHref(restored);
  history.replace(page);
  history.flush();
  if (page !== restored) history.push(restored, overPage(history.location.state));
}

export const router = createRouter({
  routeTree,
  history,
  context,
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  defaultStaleReloadMode: "blocking",
  defaultErrorComponent: PageError,
  defaultOnCatch: () => forgetShownLocation(),
});

const shownProject = () =>
  router.state.matches.find((match) => match.routeId === "/_app/p/$projectId")?.params.projectId;

const shownChat = () =>
  router.state.matches.find((match) => match.routeId === "/_app/p/$projectId/chats/$chatId")?.params.chatId;

const loaded = ({ status }: { readonly status: string }) => status === "success";

let shownLocation: ParsedLocation | undefined;

router.subscribe("onLoad", ({ toLocation }) => {
  shownLocation = toLocation;
  const { enteredProject } = toLocation.state;
  if (enteredProject !== undefined) enterProject(enteredProject);
  if (!router.state.matches.every(loaded)) return;
  lastLocation.set(toLocation.href);
  const projectId = shownProject();
  if (projectId !== undefined) rememberLocation(projectId, toLocation);
  const chatId = shownChat();
  if (chatId !== undefined) enterChat(chatId);
});

const forgetShownLocation = () => {
  const layouts = router.state.matches.slice(0, -1);
  if (!shownLocation || !layouts.every(loaded)) return;
  if (lastLocation.get() === shownLocation.href) lastLocation.set("/");
  const projectId = shownProject();
  if (projectId !== undefined) forgetLocation(projectId, shownLocation);
};

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: { readonly failure: string };
  }
}

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
  interface HistoryState {
    readonly pageIndex?: number;
    readonly revealed?: EntryRef;
    readonly composing?: string;
    readonly enteredProject?: string;
  }
}
