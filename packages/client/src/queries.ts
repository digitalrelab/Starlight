import {
  type DataTag,
  experimental_streamedQuery as streamedQuery,
  focusManager,
  hashKey,
  infiniteQueryOptions,
  mutationOptions,
  queryOptions,
  type QueryClient,
  type QueryFilters,
  type QueryKey,
  skipToken,
} from "@tanstack/react-query";
import {
  type AgentProviderId,
  type AgentProviderUsage,
  applyDraftChanges,
  type ApprovalAnswer,
  type QuestionAnswers,
  type ChatDetail,
  type ChatMessage,
  type ChatNamingFailure,
  type ChatPrompt,
  type ChatPullRequest,
  type ChatSummary,
  type ComparedFile,
  type Comparison,
  type CreatableKind,
  DEFAULT_PROJECT_ICON,
  type Entry,
  type EntryIdentity,
  entryKey,
  type EntryRef,
  type EntryTarget,
  type FileId,
  type FilterCursor,
  type FilterQuery,
  type FilterScope,
  type CliId,
  type McpServerId,
  type DeviceCode,
  type Crumb,
  type Listing,
  type Media,
  type MediaUpdate,
  type ModelChoice,
  type PageRequest,
  type Project,
  type ProjectIcon,
  type Repository,
  type Reference,
  type SearchQuery,
  type SourceKey,
  type DepartureState,
  type UpdaterState,
  type ValueQuery,
} from "@starlight/contracts";
import type { ImportRequest, MergeChoice, StarlightClient } from "./client.ts";
import { createEditSessions, type EditSessions } from "./edit-sessions.ts";
import { type LinkBase, linkBaseKey, type LinkedEntry, type NoteOrigin } from "./refs.ts";

interface NewName {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly name: string;
}

export type NameRequest = NewName &
  ({ readonly kind: CreatableKind } | { readonly entry: EntryRef; readonly sourceKey: SourceKey });

export interface EntryBatch {
  readonly directory: EntryRef;
  readonly entries: ReadonlyArray<EntryIdentity>;
}

export interface MoveRequest extends EntryBatch {
  readonly into: EntryRef;
}

export type FilterRequest = Omit<FilterQuery, "cursor" | "limit">;

export interface StoredChatFile {
  readonly chatId: string;
  readonly file: FileId;
}

export interface ChatFileSave extends StoredChatFile {
  readonly name: string;
  readonly directory: EntryRef;
}

export interface PageExport extends PageRequest {
  readonly directory: EntryRef;
  readonly name: string;
}

const FILTERED_PAGE_SIZE = 200;

const PROCESS_OUTPUT_INTERVAL_MS = 1000;

const FILE_DIFF_LIFETIME_MS = 60_000;

const directoriesKey = ["directory"] as const;

const directoryKey = (projectId: string) => [...directoriesKey, projectId] as const;

const listingKey = (projectId: string, directory: string | null, facet: "entries" | "media") =>
  [...directoryKey(projectId), directory, facet] as const;

const detailsKey = (projectId: string, directory: EntryRef) =>
  [...directoryKey(projectId), entryKey(directory), "details"] as const;

const filtersKey = (projectId: string) => ["filters", projectId] as const;

const repositoriesKey = ["repositories"] as const;
const pullRequestsKey = ["pullRequests"] as const;

const CHECKING_INTERVAL_MS = 30_000;

const linksKey = ["links"] as const;

const linkedEntryKey = [...linksKey, "linked"] as const;

const openedFileKey = [...linkedEntryKey, "opened"] as const;

const untilNextReset = (usage: ReadonlyArray<AgentProviderUsage> | undefined) => {
  const now = Date.now();
  const resets = (usage ?? []).flatMap(({ usage }) =>
    usage._tag === "Metered"
      ? usage.windows.flatMap(({ resetsAt }) => (resetsAt !== null && resetsAt > now ? [resetsAt] : []))
      : [],
  );
  return resets.length > 0 ? Math.min(...resets) - now : false;
};
const chatKey = ["chat"] as const;

export const ADDING_FILES = ["addingFiles"] as const;

const PROJECT_FOLDERS = { id: "projectFolders" };

const keptProjects = (projects: ReadonlyArray<Project>, deleted: ReadonlySet<string>) =>
  projects.filter(({ id }) => !deleted.has(id));

const keptChats = (chats: ReadonlyArray<ChatSummary>, deleted: ReadonlySet<string>) =>
  chats.filter(({ projectId }) => !deleted.has(projectId));

const latestQuery = <State>(key: string, watch: () => Promise<AsyncIterable<State>>) =>
  queryOptions({
    queryKey: [key],
    queryFn: streamedQuery<State, State | null>({
      streamFn: watch,
      reducer: (_, state) => state,
      initialValue: null,
    }),
    staleTime: Infinity,
  });

const createQueries = (client: StarlightClient, deletedProjects: ReadonlySet<string>) => ({
  projects: () =>
    queryOptions({
      queryKey: ["projects"],
      queryFn: async () => keptProjects(await client.projects.list(), deletedProjects),
    }),

  project: (id: string) =>
    queryOptions({ queryKey: ["project", id], queryFn: () => client.projects.get(id) }),

  suggestedFolders: () =>
    queryOptions({ queryKey: ["suggestedFolders"], queryFn: () => client.shell.suggestFolders() }),

  clipboardEntries: () =>
    queryOptions({
      queryKey: ["clipboardEntries"],
      queryFn: () => client.shell.readClipboardEntries(),
      staleTime: 0,
      gcTime: 0,
    }),

  notesFolder: (projectId: string) =>
    queryOptions({
      queryKey: ["notesFolder", projectId],
      queryFn: () => client.notes.folder(projectId),
      staleTime: 0,
      refetchOnWindowFocus: true,
    }),

  entries: (projectId: string, directory: EntryRef | null) =>
    queryOptions({
      queryKey: listingKey(projectId, directory && entryKey(directory), "entries"),
      queryFn: () => client.entries.list(projectId, directory),
    }),

  filteredEntries: (projectId: string, directory: EntryRef | null, request: FilterRequest) =>
    infiniteQueryOptions({
      queryKey: [...filtersKey(projectId), "entries", directory && entryKey(directory), request],
      queryFn: ({ pageParam }) =>
        client.entries.filter(projectId, directory, {
          ...request,
          cursor: pageParam,
          limit: FILTERED_PAGE_SIZE,
        }),
      initialPageParam: null as FilterCursor | null,
      getNextPageParam: ({ next }) => next,
    }),

  presentProperties: (projectId: string, directory: EntryRef | null, scope: FilterScope) =>
    queryOptions({
      queryKey: [...filtersKey(projectId), "properties", directory && entryKey(directory), scope],
      queryFn: () => client.entries.presentProperties(projectId, directory, scope),
    }),

  propertyValues: (projectId: string, directory: EntryRef | null, query: ValueQuery | null) =>
    queryOptions({
      queryKey: [...filtersKey(projectId), "values", directory && entryKey(directory), query],
      queryFn: query ? () => client.entries.propertyValues(projectId, directory, query) : skipToken,
    }),

  media: (projectId: string, directory: EntryRef | null) =>
    queryOptions({
      queryKey: listingKey(projectId, directory && entryKey(directory), "media"),
      queryFn: () => client.media.list(projectId, directory),
    }),

  fileSource: (projectId: string, directory: EntryRef, { ref, fileId }: Pick<Entry, "ref" | "fileId">) =>
    queryOptions({
      queryKey: [...directoryKey(projectId), entryKey(directory), "source", fileId, entryKey(ref)],
      queryFn: () => client.files.source(projectId, ref),
    }),

  fileDetails: (projectId: string, directory: EntryRef, { ref, fileId }: Pick<Entry, "ref" | "fileId">) =>
    queryOptions({
      queryKey: [...detailsKey(projectId, directory), fileId, entryKey(ref)],
      queryFn: () => client.files.details(projectId, ref),
    }),

  locatedEntry: (ref: EntryRef) =>
    queryOptions({
      queryKey: [...linksKey, "located", entryKey(ref)],
      queryFn: () => client.entries.locate(ref),
    }),

  favorites: (projectId: string) =>
    queryOptions({
      queryKey: ["favorites", projectId],
      queryFn: () => client.favorites.list(projectId),
      staleTime: Infinity,
    }),

  agentAccess: () => queryOptions({ queryKey: ["agentAccess"], queryFn: () => client.chats.access() }),

  messageSuggestionsEnabled: () =>
    queryOptions({
      queryKey: ["messageSuggestionsEnabled"],
      queryFn: () => client.chats.suggestionsEnabled(),
    }),

  chatNaming: () => queryOptions({ queryKey: ["chatNaming"], queryFn: () => client.chats.naming() }),

  chatNamingFailure: () =>
    queryOptions<ChatNamingFailure | null>({
      queryKey: ["chatNamingFailure"],
      queryFn: skipToken,
      gcTime: Infinity,
    }),

  ignorePatterns: () =>
    queryOptions({ queryKey: ["ignorePatterns"], queryFn: () => client.entries.ignorePatterns() }),

  resolvedEntry: (base: LinkBase, path: string) =>
    queryOptions({
      queryKey: [...linksKey, "resolved", linkBaseKey(base), path],
      queryFn: () => client.references.resolve(base, path),
    }),

  linkedEntry: (base: LinkBase, target: EntryTarget) =>
    queryOptions({
      queryKey: [...linkedEntryKey, linkBaseKey(base), target],
      queryFn: () => client.references.load(base, target),
    }),

  openedFile: (ref: EntryRef | null) =>
    queryOptions({
      queryKey: [...openedFileKey, ref && entryKey(ref)],
      queryFn: ref ? () => client.references.load({ _tag: "File", ref }, { _tag: "Entry", ref }) : skipToken,
    }),

  referenceSearch: (
    query: string,
    projectId: string | null,
    includeHidden: boolean,
    relativeTo: LinkBase | null = null,
  ) =>
    queryOptions({
      queryKey: ["referenceSearch", query, projectId, includeHidden, relativeTo && linkBaseKey(relativeTo)],
      queryFn: () => client.references.search(query, projectId, includeHidden, relativeTo),
      staleTime: 0,
    }),

  entrySearch: (query: SearchQuery | null, projectId: string | null) =>
    queryOptions({
      queryKey: ["entrySearch", query, projectId],
      queryFn: query ? () => client.entries.search(query, projectId) : skipToken,
      staleTime: 0,
    }),

  agentProviders: () =>
    queryOptions({
      queryKey: ["agentProviders"],
      queryFn: () => client.agents.providers(),
      gcTime: Infinity,
      refetchOnMount: false,
      refetchOnWindowFocus: true,
      networkMode: "online",
    }),

  agentProviderHasUpdate: (provider: AgentProviderId, version: string | undefined) =>
    queryOptions({
      queryKey: ["agentProviderHasUpdate", provider, version],
      queryFn: () => client.agents.hasUpdate(provider),
      networkMode: "online",
    }),

  agentUsage: () =>
    queryOptions({
      queryKey: ["agentUsage"],
      queryFn: () => client.agents.usage(),
      gcTime: Infinity,
      refetchOnWindowFocus: true,
      networkMode: "online",
      refetchInterval: ({ state }) => untilNextReset(state.data),
    }),

  usageHistory: () =>
    queryOptions({ queryKey: ["usageHistory"], queryFn: () => client.agents.usageHistory() }),

  repository: (projectId: string, directory: EntryRef) =>
    queryOptions<Repository | null>({
      queryKey: ["repository", projectId, entryKey(directory)],
      queryFn: skipToken,
    }),

  committed: (projectId: string, directory: EntryRef | null) =>
    queryOptions<boolean | null>({
      queryKey: ["committed", projectId, directory && entryKey(directory)],
      queryFn: skipToken,
      gcTime: 0,
    }),

  comparison: (projectId: string, directory: EntryRef | null) =>
    queryOptions<Comparison | null>({
      queryKey: ["comparison", projectId, directory && entryKey(directory)],
      queryFn: skipToken,
    }),

  fileDiff: (projectId: string, directory: EntryRef, { ref, version }: ComparedFile, from: string) =>
    queryOptions({
      queryKey: ["fileDiff", projectId, entryKey(directory), entryKey(ref), version],
      queryFn: ({ signal }) => client.comparisons.diff(projectId, directory, ref, from, signal),
      staleTime: Infinity,
      gcTime: FILE_DIFF_LIFETIME_MS,
      structuralSharing: false,
    }),

  repositories: (projectId: string | null) =>
    queryOptions({
      queryKey: [...repositoriesKey, projectId],
      queryFn: projectId === null ? skipToken : () => client.repositories.list(projectId),
      refetchOnWindowFocus: "always",
    }),

  pullRequests: (projectId: string) =>
    queryOptions({
      queryKey: [...pullRequestsKey, projectId],
      queryFn: () => client.pullRequests.list(projectId),
      refetchOnWindowFocus: true,
      refetchInterval: ({ state }) =>
        state.data?.some(({ checking }) => checking) ? CHECKING_INTERVAL_MS : false,
    }),

  pullRequestDetails: (
    chatId: string,
    { number, target, head }: Pick<ChatPullRequest, "number" | "target" | "head">,
  ) =>
    queryOptions({
      queryKey: ["pullRequestDetails", chatId, number, target, head],
      queryFn: () => client.pullRequests.details(chatId, number),
      staleTime: Infinity,
    }),

  worktreeOptions: (projectId: string) =>
    queryOptions({
      queryKey: ["worktreeOptions", projectId],
      queryFn: () => client.worktrees.options(projectId),
      refetchOnWindowFocus: "always",
    }),

  worktreeFolders: () =>
    queryOptions({
      queryKey: ["worktreeFolders"],
      queryFn: () => client.worktrees.folders(),
      staleTime: 0,
    }),

  worktreeFolderSize: (folder: EntryRef) =>
    queryOptions({
      queryKey: ["worktreeFolderSize", entryKey(folder)],
      queryFn: ({ signal }) => client.worktrees.measure(folder, signal),
    }),

  unsavedChats: (chatIds: ReadonlyArray<string>) =>
    queryOptions({
      queryKey: ["unsavedChats", chatIds],
      queryFn: () => client.chats.findUnsaved(chatIds),
      staleTime: 0,
      gcTime: 0,
    }),

  git: () =>
    queryOptions({
      queryKey: ["git"],
      queryFn: () => client.git.status(),
      refetchOnWindowFocus: true,
    }),

  cli: (cli: CliId) =>
    queryOptions({
      queryKey: ["cli", cli],
      queryFn: () => client.clis.status(cli),
      refetchOnWindowFocus: true,
      networkMode: "online",
    }),

  deviceCode: (cli: CliId) =>
    queryOptions<DeviceCode | null>({
      queryKey: ["deviceCode", cli],
      queryFn: skipToken,
      gcTime: Infinity,
    }),

  starchive: () =>
    queryOptions({
      queryKey: ["starchive"],
      queryFn: () => client.starchive.status(),
      gcTime: Infinity,
      refetchOnWindowFocus: true,
    }),

  mcpServer: (server: McpServerId) =>
    queryOptions({
      queryKey: ["mcpServer", server],
      queryFn: () => client.mcpServers.status(server),
      refetchOnWindowFocus: true,
      networkMode: "online",
    }),

  chats: () =>
    queryOptions({
      queryKey: ["chats"],
      queryFn: async () => keptChats(await client.chats.list(), deletedProjects),
    }),

  chat: (id: string) =>
    queryOptions({
      queryKey: [...chatKey, id],
      queryFn: () => client.chats.get(id),
      staleTime: Infinity,
    }),

  chatFile: (chatId: string, file: FileId | null) =>
    queryOptions({
      queryKey: [...chatKey, chatId, "file", file],
      queryFn: file === null ? skipToken : () => client.chats.file(chatId, file),
      staleTime: Infinity,
    }),

  chatEdits: (chatId: string, messageId: string, file: EntryRef) =>
    queryOptions({
      queryKey: [...chatKey, chatId, "edits", messageId, entryKey(file)],
      queryFn: () => client.chats.edits(chatId, messageId, file),
      staleTime: Infinity,
    }),

  processOutput: (chatId: string, processId: string) =>
    queryOptions({
      queryKey: [...chatKey, chatId, "processOutput", processId],
      queryFn: () => client.chats.processOutput(chatId, processId),
      staleTime: 0,
      refetchInterval: ({ state: { data } }) =>
        data === undefined || data?.live ? PROCESS_OUTPUT_INTERVAL_MS : false,
    }),

  hasRunningProcesses: (chatIds: ReadonlyArray<string>) =>
    queryOptions({
      queryKey: ["hasRunningProcesses", chatIds],
      queryFn: () => client.chats.hasRunningProcesses(chatIds),
      staleTime: 0,
      gcTime: 0,
    }),

  diskUsage: () =>
    queryOptions({
      queryKey: ["diskUsage"],
      queryFn: () => client.disk.usage(),
      staleTime: 0,
      refetchOnWindowFocus: true,
    }),

  updater: () => latestQuery<UpdaterState>("updater", client.updates.watch),

  departure: () => latestQuery<DepartureState>("departure", client.departure.watch),

  updateChanges: (since: string) =>
    queryOptions({
      queryKey: ["update-changes", since],
      queryFn: since ? () => client.updates.changes(since) : skipToken,
      staleTime: ({ state }) => (state.data ? Infinity : 0),
      gcTime: Infinity,
    }),
});

const cacheProject = (queryClient: QueryClient, queries: Queries, project: Project) => {
  queryClient.setQueryData(queries.project(project.id).queryKey, project);
  queryClient.setQueryData(queries.projects().queryKey, (list) =>
    list?.map((listed) => (listed.id === project.id ? project : listed)),
  );
};

const refreshListings = (
  queryClient: QueryClient,
  queries: Queries,
  projectId: string,
  directories: ReadonlyArray<EntryRef | null>,
) =>
  Promise.all([
    ...directories.map((directory) => queryClient.invalidateQueries(queries.entries(projectId, directory))),
    queryClient.invalidateQueries({ queryKey: filtersKey(projectId) }),
  ]);

const refreshNamed = (
  queryClient: QueryClient,
  queries: Queries,
  error: Error | null,
  { projectId, directory }: NewName,
) => {
  const refreshed = Promise.all([
    refreshListings(queryClient, queries, projectId, [directory]),
    queryClient.invalidateQueries({ queryKey: openedFileKey }),
  ]);
  return error ? undefined : refreshed;
};

const providerSetup = (
  queryClient: QueryClient,
  queries: Queries,
  step: string,
  provider: AgentProviderId,
  run: (provider: AgentProviderId) => Promise<void>,
) =>
  mutationOptions({
    mutationKey: [step, provider],
    mutationFn: () => run(provider),
    onSettled: () => queryClient.invalidateQueries(queries.agentProviders()),
  });

interface ChatDeletion {
  readonly chatIds: ReadonlyArray<string>;
  readonly discard: ReadonlyArray<string>;
}

const settingMutation = <Value>(
  queryClient: QueryClient,
  { queryKey }: { readonly queryKey: DataTag<QueryKey, Value, Error> },
  save: (value: Value) => Promise<void>,
) =>
  mutationOptions({
    mutationFn: (value: Value) => save(value),
    onMutate: async (value) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Value>(queryKey, () => value);
    },
    onError: () => queryClient.invalidateQueries({ queryKey }),
  });

const createMutations = (
  client: StarlightClient,
  queryClient: QueryClient,
  queries: Queries,
  sessions: EditSessions,
  deletedProjects: Set<string>,
) => ({
  pickDirectory: () => mutationOptions({ mutationFn: () => client.shell.pickDirectory() }),

  showInFileManager: () =>
    mutationOptions({ mutationFn: (entry: EntryRef) => client.shell.showInFileManager(entry) }),

  openInDefaultApp: () =>
    mutationOptions({ mutationFn: (entry: EntryRef) => client.shell.openInDefaultApp(entry) }),

  copyImage: () => mutationOptions({ mutationFn: (entry: EntryRef) => client.shell.copyImage(entry) }),

  copyEntries: () =>
    mutationOptions({
      mutationFn: (entries: readonly [EntryRef, ...Array<EntryRef>]) => client.shell.copyEntries(entries),
    }),

  showCopyInFileManager: () =>
    mutationOptions({
      mutationFn: async (copyId: string) => {
        const { folder } = await queryClient.ensureQueryData(queries.project(copyId));
        return client.shell.showInFileManager(folder.ref);
      },
    }),

  setIgnorePatterns: () =>
    mutationOptions({
      mutationFn: (patterns: ReadonlyArray<string>) => client.entries.setIgnorePatterns(patterns),
      onSuccess: (patterns) => {
        queryClient.setQueryData(queries.ignorePatterns().queryKey, patterns);
        return queryClient.invalidateQueries({ queryKey: repositoriesKey });
      },
    }),

  checkForUpdates: () => mutationOptions({ mutationFn: () => client.updates.check() }),

  downloadUpdate: () => mutationOptions({ mutationFn: () => client.updates.download() }),

  restartToUpdate: () =>
    mutationOptions({
      mutationFn: ({ wait }: { readonly wait: boolean }) => client.updates.restart(wait),
    }),

  cancelDeparture: () => mutationOptions({ mutationFn: () => client.departure.cancel() }),

  startChat: () =>
    mutationOptions({
      mutationFn: ({
        projectId,
        prompt,
        model,
        base,
      }: {
        readonly projectId: string;
        readonly prompt: ChatPrompt;
        readonly model: ModelChoice;
        readonly base: string | null;
      }) => client.chats.start(projectId, prompt, model, base),
    }),

  setAgentAccess: () => settingMutation(queryClient, queries.agentAccess(), client.chats.setAccess),

  setChatNaming: () => settingMutation(queryClient, queries.chatNaming(), client.chats.setNaming),
  setMessageSuggestionsEnabled: () =>
    settingMutation(queryClient, queries.messageSuggestionsEnabled(), client.chats.setSuggestionsEnabled),

  answerApproval: (chatId: string) =>
    mutationOptions({
      mutationFn: ({ id, answer }: { readonly id: string; readonly answer: ApprovalAnswer }) =>
        client.chats.answerApproval(chatId, id, answer),
    }),

  provideSecrets: (chatId: string) =>
    mutationOptions({
      mutationFn: ({
        id,
        secrets,
        allowRepeats,
      }: {
        readonly id: string;
        readonly secrets: ReadonlyArray<string | null>;
        readonly allowRepeats: boolean;
      }) => client.chats.provideSecrets(chatId, id, secrets, allowRepeats),
      gcTime: 0,
    }),

  answerQuestions: (chatId: string) =>
    mutationOptions({
      mutationFn: ({ id, answers }: { readonly id: string; readonly answers: QuestionAnswers }) =>
        client.chats.answerQuestions(chatId, id, answers),
    }),

  mergePullRequest: (projectId: string, chatId: string) =>
    mutationOptions({
      mutationKey: ["mergePullRequest", chatId],
      mutationFn: (choice: MergeChoice) => client.pullRequests.merge(chatId, choice),
      onSuccess: async (_, { number }) => {
        const { queryKey } = queries.pullRequests(projectId);
        await queryClient.cancelQueries({ queryKey });
        queryClient.setQueryData(queryKey, (pullRequests) =>
          pullRequests?.map((each) =>
            each.chatId === chatId && each.number === number
              ? { ...each, state: "merged" as const, notice: null, checking: false, merge: null }
              : each,
          ),
        );
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: pullRequestsKey }),
    }),

  stopProcess: (chatId: string) =>
    mutationOptions({ mutationFn: (processId: string) => client.chats.stopProcess(chatId, processId) }),

  dismissProcess: (chatId: string) =>
    mutationOptions({ mutationFn: (processId: string) => client.chats.dismissProcess(chatId, processId) }),

  sendMessage: () =>
    mutationOptions({
      mutationFn: ({
        chatId,
        prompt,
        model,
        steer,
      }: {
        readonly chatId: string;
        readonly prompt: ChatPrompt;
        readonly model: ModelChoice;
        readonly steer: boolean;
      }) => client.chats.send(chatId, prompt, model, steer),
    }),

  sendQueuedMessage: (chatId: string) =>
    mutationOptions({ mutationFn: (messageId: string) => client.chats.sendQueued(chatId, messageId) }),

  removeQueuedMessage: (chatId: string) =>
    mutationOptions({ mutationFn: (messageId: string) => client.chats.removeQueued(chatId, messageId) }),

  editMessage: (chatId: string) =>
    mutationOptions({
      mutationFn: ({
        messageId,
        prompt,
        model,
      }: {
        readonly messageId: string;
        readonly prompt: ChatPrompt;
        readonly model: ModelChoice;
      }) => client.chats.edit(chatId, messageId, prompt, model),
    }),

  rewindChat: (chatId: string) =>
    mutationOptions({ mutationFn: (messageId: string) => client.chats.rewind(chatId, messageId) }),

  resumeQueue: () => mutationOptions({ mutationFn: (chatId: string) => client.chats.resumeQueue(chatId) }),

  retrySetup: () => mutationOptions({ mutationFn: (chatId: string) => client.chats.retrySetup(chatId) }),

  continueReply: () =>
    mutationOptions({ mutationFn: (chatId: string) => client.chats.continueReply(chatId) }),

  continueFresh: () =>
    mutationOptions({ mutationFn: (chatId: string) => client.chats.continueFresh(chatId) }),

  compactChat: () => mutationOptions({ mutationFn: (chatId: string) => client.chats.compact(chatId) }),

  clearRenditions: () =>
    mutationOptions({
      mutationFn: () => client.disk.clearRenditions(),
      onSettled: () => queryClient.invalidateQueries(queries.diskUsage()),
    }),

  prepareAgentProviders: () => mutationOptions({ mutationFn: () => client.agents.prepare() }),

  installAgentProvider: (provider: AgentProviderId) =>
    providerSetup(queryClient, queries, "installAgentProvider", provider, client.agents.install),

  signInAgentProvider: (provider: AgentProviderId) =>
    providerSetup(queryClient, queries, "signInAgentProvider", provider, client.agents.signIn),

  updateAgentProvider: (provider: AgentProviderId) =>
    providerSetup(queryClient, queries, "updateAgentProvider", provider, client.agents.update),

  cancelAgentProviderSetup: () =>
    mutationOptions({ mutationFn: (provider: AgentProviderId) => client.agents.cancelSetup(provider) }),

  installGit: () => mutationOptions({ mutationKey: ["installGit"], mutationFn: () => client.git.install() }),

  installCli: (cli: CliId) =>
    mutationOptions({
      mutationKey: ["installCli", cli],
      mutationFn: () => client.clis.install(cli),
      onSettled: () => queryClient.invalidateQueries(queries.cli(cli)),
    }),

  signInCli: (cli: CliId) =>
    mutationOptions({
      mutationKey: ["signInCli", cli],
      mutationFn: () =>
        client.clis.signIn(cli, (code) => queryClient.setQueryData(queries.deviceCode(cli).queryKey, code)),
      onSettled: async () => {
        await queryClient.invalidateQueries(queries.cli(cli));
        queryClient.setQueryData(queries.deviceCode(cli).queryKey, null);
      },
    }),

  cancelCliSetup: (cli: CliId) => mutationOptions({ mutationFn: () => client.clis.cancelSetup(cli) }),

  signOutOfCloudflare: () =>
    mutationOptions({
      mutationFn: () => client.cloudflare.signOut(),
      onSettled: () => queryClient.invalidateQueries(queries.cli("cloudflare")),
    }),

  signInToStarchive: () =>
    mutationOptions({
      mutationKey: ["signInToStarchive"],
      mutationFn: () => client.starchive.signIn(),
      onSettled: () => queryClient.invalidateQueries(queries.starchive()),
    }),

  cancelStarchiveSignIn: () => mutationOptions({ mutationFn: () => client.starchive.cancelSignIn() }),

  signOutOfStarchive: () =>
    mutationOptions({
      mutationFn: () => client.starchive.signOut(),
      onSettled: () => queryClient.invalidateQueries(queries.starchive()),
    }),

  signInToMcpServer: (server: McpServerId) =>
    mutationOptions({
      mutationKey: ["signInToMcpServer", server],
      mutationFn: () => client.mcpServers.signIn(server),
      onSettled: () => queryClient.invalidateQueries(queries.mcpServer(server)),
    }),

  cancelMcpServerSignIn: (server: McpServerId) =>
    mutationOptions({ mutationFn: () => client.mcpServers.cancelSignIn(server) }),

  signOutOfMcpServer: (server: McpServerId) =>
    mutationOptions({
      mutationFn: () => client.mcpServers.signOut(server),
      onSettled: () => queryClient.invalidateQueries(queries.mcpServer(server)),
    }),

  renameChat: () =>
    mutationOptions({
      mutationFn: ({ chatId, title }: { readonly chatId: string; readonly title: string }) =>
        client.chats.rename(chatId, title),
      onSuccess: (chat) => {
        queryClient.setQueryData(queries.chat(chat.id).queryKey, (detail) => detail && { ...detail, chat });
        queryClient.setQueryData(queries.chats().queryKey, (chats) =>
          chats?.map((listed) => (listed.id === chat.id ? { ...listed, title: chat.title } : listed)),
        );
      },
    }),

  stopReply: () => mutationOptions({ mutationFn: (chatId: string) => client.chats.stop(chatId) }),

  copyChatImage: () =>
    mutationOptions({
      mutationFn: async ({ chatId, file }: StoredChatFile) =>
        client.shell.copyImage(await client.chats.locateFile(chatId, file)),
    }),

  saveChatFile: () =>
    mutationOptions({
      mutationFn: ({ chatId, file, name, directory }: ChatFileSave) =>
        client.chats.saveFile(chatId, file, name, directory),
    }),

  exportPage: (projectId: string) =>
    mutationOptions({
      mutationKey: ADDING_FILES,
      mutationFn: async ({ directory, name, ...request }: PageExport) =>
        client.entries.addFile(projectId, directory, name, await client.shell.renderPage(request)),
    }),

  copyPage: () => mutationOptions({ mutationFn: (request: PageRequest) => client.shell.copyPage(request) }),

  exportMessage: (projectId: string, directory: EntryRef) =>
    mutationOptions({
      mutationKey: ADDING_FILES,
      mutationFn: ({ chatId, messageId }: { readonly chatId: string; readonly messageId: string }) =>
        client.chats.exportMessage(chatId, messageId, projectId, directory),
    }),

  deleteChats: () =>
    mutationOptions({
      mutationFn: ({ chatIds, discard }: ChatDeletion) => client.chats.remove(chatIds, discard),
      onSettled: (removed) => {
        for (const id of removed?.deleted ?? []) queryClient.removeQueries(queries.chat(id));
        return queryClient.invalidateQueries(queries.worktreeFolders());
      },
    }),

  markChatsRead: () =>
    mutationOptions({ mutationFn: (chatIds: ReadonlyArray<string>) => client.chats.markRead(chatIds) }),

  setFavorite: () =>
    mutationOptions({
      mutationFn: ({
        projectId,
        target,
        favorite,
      }: {
        readonly projectId: string;
        readonly target: Reference;
        readonly favorite: boolean;
      }) => (favorite ? client.favorites.add(projectId, target) : client.favorites.remove(projectId, target)),
      onSuccess: (_, { projectId }) => queryClient.invalidateQueries(queries.favorites(projectId)),
    }),

  openFolder: () =>
    mutationOptions({
      scope: PROJECT_FOLDERS,
      mutationFn: async (requested: EntryRef) => {
        const { folder, project } = await client.projects.inspectFolder(requested);
        return (
          project ??
          client.projects.create({
            id: crypto.randomUUID(),
            name: folder.name,
            icon: DEFAULT_PROJECT_ICON,
            folder: folder.ref,
          })
        );
      },
      onSuccess: (project) => {
        queryClient.setQueryData(queries.projects().queryKey, (list) =>
          list?.some(({ id }) => id === project.id) ? list : list && [...list, project],
        );
        cacheProject(queryClient, queries, project);
      },
    }),

  renameProject: () =>
    mutationOptions({
      mutationFn: ({ projectId, name }: { readonly projectId: string; readonly name: string }) =>
        client.projects.rename(projectId, name),
      onSuccess: (project) => cacheProject(queryClient, queries, project),
    }),

  setProjectIcon: () =>
    mutationOptions({
      mutationFn: ({ projectId, icon }: { readonly projectId: string; readonly icon: ProjectIcon }) =>
        client.projects.setIcon(projectId, icon),
      onMutate: ({ projectId, icon }) => {
        const previous = queryClient.getQueryData(queries.project(projectId).queryKey);
        if (previous) cacheProject(queryClient, queries, { ...previous, icon });
        return previous;
      },
      onError: (_error, _input, previous) => {
        if (previous) cacheProject(queryClient, queries, previous);
      },
      onSuccess: (project) => cacheProject(queryClient, queries, project),
    }),

  rebaseLinks: (projectId: string) =>
    mutationOptions({
      mutationFn: ({ text, base }: { readonly text: string; readonly base: LinkBase }) =>
        client.references.rebase(text, base, projectId),
    }),

  saveNote: (origin: NoteOrigin) =>
    mutationOptions({
      mutationFn: ({ title, text }: { readonly title: string; readonly text: string }) =>
        client.notes.save(origin, title, text),
    }),

  setNotesFolder: (projectId: string) =>
    mutationOptions({
      mutationFn: (folder: EntryRef | null) => client.notes.setFolder(projectId, folder),
      onMutate: () => queryClient.cancelQueries(queries.notesFolder(projectId)),
      onSuccess: (folder) => queryClient.setQueryData(queries.notesFolder(projectId).queryKey, folder),
    }),

  deleteProject: () =>
    mutationOptions({
      scope: PROJECT_FOLDERS,
      mutationFn: ({
        projectId,
        discard,
      }: {
        readonly projectId: string;
        readonly discard: ReadonlyArray<string>;
      }) => client.projects.remove(projectId, discard),
      onMutate: ({ projectId }) => {
        deletedProjects.add(projectId);
        queryClient.setQueryData(
          queries.projects().queryKey,
          (list) => list && keptProjects(list, deletedProjects),
        );
        queryClient.setQueryData(
          queries.chats().queryKey,
          (list) => list && keptChats(list, deletedProjects),
        );
      },
      onError: (_error, { projectId }) => {
        deletedProjects.delete(projectId);
        return Promise.all([
          queryClient.invalidateQueries(queries.projects()),
          queryClient.invalidateQueries(queries.chats()),
        ]);
      },
      onSettled: (removed, _error, { projectId }) => {
        if (!removed) return;
        for (const id of removed.deleted) queryClient.removeQueries(queries.chat(id));
        queryClient.removeQueries(queries.project(projectId));
        queryClient.removeQueries({ queryKey: directoryKey(projectId) });
        queryClient.removeQueries({ queryKey: filtersKey(projectId) });
        queryClient.removeQueries(queries.favorites(projectId));
        queryClient.removeQueries(queries.notesFolder(projectId));
        return queryClient.invalidateQueries(queries.chats());
      },
    }),

  nameEntry: () =>
    mutationOptions({
      mutationKey: ["nameEntry"],
      mutationFn: (request: NameRequest) =>
        "entry" in request
          ? client.entries.rename(request.projectId, request.entry, request.sourceKey, request.name)
          : client.entries.create(request.projectId, request.directory, request.name, request.kind),
      onSettled: (_named, error, request) => refreshNamed(queryClient, queries, error, request),
    }),

  addEmptyFile: () =>
    mutationOptions({
      mutationFn: ({ projectId, directory, name }: NewName) =>
        client.entries.addFile(projectId, directory, name, new Uint8Array()),
      onSettled: (_added, error, request) => refreshNamed(queryClient, queries, error, request),
    }),

  addFile: (projectId: string, directory: EntryRef) =>
    mutationOptions({
      mutationKey: ADDING_FILES,
      scope: { id: "addFile" },
      mutationFn: async ({ name, content }: { readonly name: string; readonly content: Blob }) =>
        client.entries.addFile(projectId, directory, name, new Uint8Array(await content.arrayBuffer())),
    }),

  importFile: (projectId: string, directory: EntryRef) =>
    mutationOptions({
      mutationKey: ADDING_FILES,
      mutationFn: (request: ImportRequest) => client.entries.importFile(projectId, directory, request),
    }),

  moveEntries: (projectId: string) =>
    mutationOptions({
      mutationFn: ({ directory, entries, into }: MoveRequest) =>
        client.entries.move(projectId, directory, entries, into),
      onMutate: async ({ directory, entries }) => {
        const { queryKey } = queries.entries(projectId, directory);
        await queryClient.cancelQueries({ queryKey });
        const moving = new Set(entries.map(({ name }) => name));
        queryClient.setQueryData(
          queryKey,
          (listing) =>
            listing && { ...listing, entries: listing.entries.filter(({ name }) => !moving.has(name)) },
        );
      },
      onSettled: (_outcome, _error, { directory, into }) => {
        void refreshListings(queryClient, queries, projectId, [into, directory]);
      },
    }),

  pasteEntries: (projectId: string) =>
    mutationOptions({
      mutationFn: async (directory: EntryRef) => {
        const entries = await client.shell.readClipboardEntries();
        return entries.length === 0 ? null : client.entries.paste(projectId, directory, entries);
      },
      onSettled: (_outcome, _error, directory) =>
        refreshListings(queryClient, queries, projectId, [directory]),
    }),

  trashEntries: (projectId: string) =>
    mutationOptions({
      mutationFn: async ({ directory, entries }: EntryBatch) => {
        await sessions.settle();
        const outcome = await client.entries.trash(projectId, directory, entries);
        sessions.discard(outcome.trashedFiles);
        return outcome;
      },
      onSettled: (_outcome, _error, { directory }) =>
        Promise.all([
          refreshListings(queryClient, queries, projectId, [directory]),
          queryClient.invalidateQueries({ queryKey: linksKey }),
        ]),
    }),

  changeProjectFolder: (projectId: string) =>
    mutationOptions({
      scope: PROJECT_FOLDERS,
      mutationFn: (folder: EntryRef) => client.projects.changeFolder(projectId, folder),
      onSuccess: (project) => {
        cacheProject(queryClient, queries, project);
        return Promise.all([
          queryClient.invalidateQueries({ queryKey: directoryKey(projectId) }),
          queryClient.invalidateQueries({ queryKey: filtersKey(projectId) }),
          queryClient.invalidateQueries(queries.favorites(projectId)),
          queryClient.invalidateQueries(queries.notesFolder(projectId)),
          queryClient.invalidateQueries(queries.repositories(projectId)),
          queryClient.invalidateQueries(queries.worktreeOptions(projectId)),
        ]);
      },
    }),
});

const messageIndex = ({ messages }: ChatDetail, id: string) =>
  messages.findLastIndex((each) => each.id === id);

const withMessage = (detail: ChatDetail, message: ChatMessage): ChatDetail => {
  const index = messageIndex(detail, message.id);
  return {
    ...detail,
    historyRevision: null,
    messages: index < 0 ? [...detail.messages, message] : detail.messages.with(index, message),
    draft: detail.draft?.id === message.id ? null : detail.draft,
    queue: {
      ...detail.queue,
      messages: detail.queue.messages.filter(({ id }) => id !== message.id),
    },
  };
};

const updatedMedia = (media: ReadonlyArray<Media>, updates: ReadonlyMap<string, MediaUpdate>) => {
  let next: Array<Media> | undefined;
  media.forEach((item, index) => {
    const update = updates.get(item.fileId);
    if (!update || (item.placeholder === update.placeholder && item.transparent === update.transparent))
      return;
    next ??= media.slice();
    next[index] = { ...item, ...update };
  });
  return next;
};

const shareDirectoryWatch = <Value>(
  queryClient: QueryClient,
  query: (projectId: string, directory: EntryRef) => { readonly queryKey: DataTag<QueryKey, Value, Error> },
  watch: (projectId: string, directory: EntryRef, publish: (value: Value) => void) => () => void,
) => {
  const active = new Map<string, { users: Set<() => void>; stop: () => void }>();
  return (projectId: string, directory: EntryRef) => {
    const { queryKey } = query(projectId, directory);
    const key = hashKey(queryKey);
    let subscription = active.get(key);
    if (!subscription) {
      const stop = watch(projectId, directory, (value) =>
        queryClient.setQueryData<Value>(queryKey, () => value),
      );
      subscription = { users: new Set(), stop };
      active.set(key, subscription);
    }
    const release = () => {
      if (!subscription.users.delete(release) || subscription.users.size > 0) return;
      active.delete(key);
      subscription.stop();
    };
    subscription.users.add(release);
    return release;
  };
};

const createSubscriptions = (client: StarlightClient, queryClient: QueryClient, queries: Queries) => ({
  linkUpdates: client.links.watch,
  agentUsage: () =>
    client.agents.watchUsage((usage) => {
      queryClient.setQueryData(queries.agentUsage().queryKey, usage);
      void queryClient.invalidateQueries({ queryKey: queries.usageHistory().queryKey });
    }),
  chatNamingFailure: (onChange: (failure: ChatNamingFailure | null) => void) => {
    let isInitial = true;
    return client.chats.watchNamingFailure((failure) => {
      queryClient.setQueryData(queries.chatNamingFailure().queryKey, failure);
      if (!isInitial) onChange(failure);
      isInitial = false;
    });
  },
  pullRequests: () =>
    client.pullRequests.watch(() => void queryClient.invalidateQueries({ queryKey: pullRequestsKey })),
  chats: () => client.chats.watchList(() => void queryClient.invalidateQueries(queries.chats())),
  chat: (id: string) => {
    const { queryKey } = queries.chat(id);
    const update = (change: (detail: ChatDetail) => ChatDetail) =>
      queryClient.setQueryData(queryKey, (detail) => detail && change(detail));

    const historyRevision = queryClient.getQueryData(queryKey)?.historyRevision ?? null;
    return client.chats.watch(id, historyRevision, (event) => {
      switch (event._tag) {
        case "Snapshot":
          return queryClient.setQueryData(queryKey, event.detail);
        case "HistoryUnchanged":
          return update((detail) => ({ ...detail, ...event.state }));
        case "TitleChanged":
          return update((detail) => ({ ...detail, chat: { ...detail.chat, title: event.title } }));
        case "ContextChanged":
          return update((detail) => ({ ...detail, context: event.context }));
        case "DraftStarted":
          return update((current) => {
            const detail = event.messages.reduce(withMessage, current);
            const { draft } = event;
            if (detail.draft?.id === draft.id) {
              if (detail.draft.revision > draft.revision) return detail;
            } else if (messageIndex(detail, draft.id) >= 0) return detail;
            return { ...detail, draft };
          });
        case "DraftChanged":
          return update((detail) =>
            detail.draft?.id === event.id && event.revision > detail.draft.revision
              ? { ...detail, draft: applyDraftChanges(detail.draft, event.changes) }
              : detail,
          );
        case "MessageChanged":
          return update((detail) => withMessage(detail, event.message));
        case "QueueChanged":
          return update((detail) => ({ ...detail, queue: event.queue }));
        case "ApprovalsChanged":
          return update((detail) => ({ ...detail, approvals: event.approvals }));
        case "ProcessesChanged":
          return update((detail) => ({ ...detail, processes: event.processes }));
        case "SuggestionChanged":
          return update((detail) => ({ ...detail, suggestion: event.suggestion }));
      }
    });
  },
  favorites: (projectId: string) => {
    const start = () =>
      client.favorites.watch(projectId, (favorites) => {
        queryClient.setQueryData(queries.favorites(projectId).queryKey, favorites);
      });
    let stop = start();
    const unsubscribe = focusManager.subscribe((focused) => {
      if (!focused) return;
      stop();
      stop = start();
    });
    return () => {
      unsubscribe();
      stop();
    };
  },
  repository: shareDirectoryWatch(queryClient, queries.repository, client.repositories.watch),
  committed: shareDirectoryWatch(queryClient, queries.committed, client.repositories.watchCommitted),
  comparison: shareDirectoryWatch(queryClient, queries.comparison, client.comparisons.watch),
  media: (projectId: string, directory: EntryRef) =>
    client.media.process(projectId, directory, (updates) => {
      const byFileId = new Map<string, MediaUpdate>();
      for (const update of updates) byFileId.set(update.fileId, update);
      queryClient.setQueryData(
        queries.media(projectId, directory).queryKey,
        (media) => media && updatedMedia(media, byFileId),
      );
      const prefix = detailsKey(projectId, directory);
      const affected: QueryFilters = {
        queryKey: prefix,
        predicate: ({ queryKey }) => {
          const fileId = queryKey[prefix.length];
          return typeof fileId === "string" && byFileId.has(fileId);
        },
      };
      void queryClient.cancelQueries(affected).then(() => queryClient.invalidateQueries(affected));
    }),
  entries: (projectId: string) =>
    client.entries.watch(projectId, (change) => {
      if (change._tag === "Indexed" || change._tag === "Cataloged") {
        void queryClient.invalidateQueries({ queryKey: filtersKey(projectId) });
        if (change._tag === "Indexed") void queryClient.invalidateQueries({ queryKey: linksKey });
        return;
      }
      if (change._tag === "Resync") {
        void queryClient.invalidateQueries({ queryKey: linkedEntryKey });
        void queryClient.invalidateQueries({ queryKey: directoryKey(projectId) });
        return;
      }
      const stale = new Set(change.directories.map(entryKey));
      const isStaleCrumb = ({ ref }: Crumb) => stale.has(entryKey(ref));
      const isStale = (directory: string) =>
        stale.has(directory) ||
        (queryClient
          .getQueryData<Listing>(listingKey(projectId, directory, "entries"))
          ?.trail.some(isStaleCrumb) ??
          false);
      const isStaleLink = (linked: LinkedEntry | undefined) =>
        !linked?.location || stale.has(entryKey(linked.entry.ref)) || linked.trail.some(isStaleCrumb);
      void queryClient.invalidateQueries({
        queryKey: linkedEntryKey,
        predicate: ({ queryKey }) => isStaleLink(queryClient.getQueryData<LinkedEntry>(queryKey)),
      });
      void queryClient.invalidateQueries({
        queryKey: directoryKey(projectId),
        predicate: ({ queryKey: [, , directory] }) => typeof directory === "string" && isStale(directory),
      });
    }),
});

export const createQueryOptions = (client: StarlightClient, queryClient: QueryClient) => {
  const deletedProjects = new Set<string>();
  const queries = createQueries(client, deletedProjects);
  const sessions = createEditSessions(client, (saved) => {
    const key = entryKey(saved);
    void queryClient.resetQueries({
      queryKey: directoriesKey,
      predicate: ({ queryKey: [, , , facet, , file] }) => facet === "source" && file === key,
    });
  });
  return {
    queries,
    mutations: createMutations(client, queryClient, queries, sessions, deletedProjects),
    subscriptions: createSubscriptions(client, queryClient, queries),
    sessions,
  };
};

export type Queries = ReturnType<typeof createQueries>;
export type Mutations = ReturnType<typeof createMutations>;
export type Subscriptions = ReturnType<typeof createSubscriptions>;
