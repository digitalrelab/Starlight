import { createClient, createQueryOptions, type EntryRef } from "@starlight/client";
import { toastFailure } from "@starlight/ui";
import { focusManager, MutationCache, QueryClient } from "@tanstack/react-query";
import { createHashHistory, createRouter, type ParsedLocation } from "@tanstack/react-router";
import { portSources } from "./lib/ports.ts";
import { settleDrafts } from "./features/agent/chat-drafts.ts";
import { parseNewChatSearch } from "./features/navigation/chat-links.ts";
import {
  enterProject,
  forgetLocation,
  latestProjectIn,
  rememberLocation,
} from "./features/projects/project-memory.ts";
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
if (!window.location.hash) history.replaceState(null, "", `#${lastLocation.get()}`);

export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  context,
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  defaultErrorComponent: PageError,
  defaultOnCatch: () => forgetShownLocation(),
});

void Promise.all([
  queryClient.fetchQuery(context.queries.projects()),
  queryClient.fetchQuery(context.queries.chats()),
]).then(
  ([projects, chats]) =>
    settleDrafts(projects, chats, parseNewChatSearch(router.latestLocation.search).draft),
  () => {},
);

const resolvedProject = () => {
  const { matches } = router.state;
  if (!matches.some(({ routeId }) => routeId === "/_app")) return null;
  const params: { readonly projectId?: string; readonly chatId?: string } = matches.at(-1)?.params ?? {};
  const { projectId, chatId } = params;
  if (projectId !== undefined) return projectId;
  if (chatId === undefined) return null;
  const owner = queryClient.getQueryData(context.queries.chat(chatId).queryKey)?.chat.projectId;
  const projects = queryClient.getQueryData(context.queries.projects().queryKey) ?? [];
  const latestId = latestProjectIn(projects)?.id ?? null;
  return owner === latestId ? latestId : null;
};

const loaded = ({ status }: { readonly status: string }) => status === "success";

let shownLocation: ParsedLocation | undefined;

router.subscribe("onLoad", ({ toLocation }) => {
  shownLocation = toLocation;
  const { enteredProject } = toLocation.state;
  if (enteredProject !== undefined) enterProject(enteredProject);
  if (!router.state.matches.every(loaded)) return;
  lastLocation.set(toLocation.href);
  const projectId = resolvedProject();
  if (projectId !== null) rememberLocation(projectId, toLocation);
});

const forgetShownLocation = () => {
  const layouts = router.state.matches.slice(0, -1);
  if (!shownLocation || !layouts.every(loaded)) return;
  if (lastLocation.get() === shownLocation.href) lastLocation.set("/");
  forgetLocation(resolvedProject(), shownLocation);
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
    readonly closesToPrevious?: boolean;
    readonly revealed?: EntryRef;
    readonly composing?: string;
    readonly enteredProject?: string;
  }
}
