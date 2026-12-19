import {
  type AgentProviderId,
  type AgentProviderUsage,
  type ApprovalAnswer,
  type QuestionAnswers,
  type AgentAccess,
  type ChatEvent,
  type ChatId,
  type ChatNaming,
  type ChatNamingFailure,
  type ChatPrompt,
  type Comparison,
  type CreatableKind,
  type EntryChange,
  EntryId,
  type EntryIdentity,
  type EntryRef,
  type EntryTarget,
  type Favorite,
  type FileId,
  type FileVersion,
  type FilterQuery,
  type FilterScope,
  type CliId,
  type McpServerId,
  type DeviceCode,
  type MediaUpdate,
  HostRpcs,
  type LinkUpdate,
  type MergeRequest,
  type ModelChoice,
  ShellRpcs,
  type NewProject,
  type PageRequest,
  type ProjectIcon,
  type ProjectId,
  type Repository,
  type Reference,
  type SearchQuery,
  type SourceKey,
  type ValueQuery,
} from "@starlight/contracts";
import { Context, Effect, Layer, ManagedRuntime, Stream, Redacted } from "effect";
import { RpcClient, type RpcClientError } from "effect/rpc";
import { diskUsageOf } from "./disk-usage.ts";
import type { LinkBase, LinkedEntry, NoteOrigin } from "./refs.ts";
import { layerScheduler } from "./scheduler.ts";
import { layerMessagePort } from "./transport.ts";

type HostClient = RpcClient.FromGroup<typeof HostRpcs, RpcClientError.RpcClientError>;
type ShellClient = RpcClient.FromGroup<typeof ShellRpcs, RpcClientError.RpcClientError>;

const unavailable = () => Effect.succeed(null);

class Host extends Context.Service<Host, HostClient>()("@starlight/client/Host") {}
class Shell extends Context.Service<Shell, ShellClient>()("@starlight/client/Shell") {}

export type MergeChoice = Omit<MergeRequest, "chatId">;

export interface SecretSubmission {
  readonly id: string;
  readonly secrets: ReadonlyArray<string | null>;
  readonly allowRepeats: boolean;
}

export interface ImportRequest {
  readonly path: string;
  readonly signal: AbortSignal;
  readonly onCopied: (copied: number) => void;
}

export interface ProjectDraft extends Omit<NewProject, "id"> {
  readonly id: string;
}

export interface PortSources {
  readonly host: () => Promise<MessagePort>;
  readonly shell: () => Promise<MessagePort>;
}

export const createClient = (ports: PortSources) => {
  const runtime = ManagedRuntime.make(
    Layer.mergeAll(
      Layer.effect(Host)(RpcClient.make(HostRpcs)).pipe(Layer.provide(layerMessagePort(ports.host))),
      Layer.effect(Shell)(RpcClient.make(ShellRpcs)).pipe(Layer.provide(layerMessagePort(ports.shell))),
    ).pipe(Layer.provideMerge(layerScheduler)),
  );
  const host = <A, E>(f: (client: HostClient) => Effect.Effect<A, E>, options?: Effect.RunOptions) =>
    runtime.runPromise(Host.use(f), options);
  const shell = <A, E>(f: (client: ShellClient) => Effect.Effect<A, E>) => runtime.runPromise(Shell.use(f));
  const watch = <A, E>(
    name: string,
    stream: (client: HostClient) => Stream.Stream<A, E>,
    onEvent: (event: A) => void,
  ) => {
    const fiber = runtime.runFork(
      Host.use((c) => stream(c).pipe(Stream.runForEach((event) => Effect.sync(() => onEvent(event))))).pipe(
        Effect.catchCause((cause) => Effect.logWarning(`${name} watch ended`, cause)),
      ),
    );
    return () => fiber.interruptUnsafe();
  };
  const id = (projectId: string) => projectId as ProjectId;
  const optionalId = (projectId: string | null) => projectId as ProjectId | null;
  const chat = (chatId: string) => chatId as ChatId;
  const linkBase = (base: LinkBase) => (base._tag === "Project" ? { ...base, id: id(base.id) } : base);
  const noteOrigin = (origin: NoteOrigin) =>
    origin._tag === "Chat"
      ? { ...origin, id: chat(origin.id) }
      : { ...origin, projectId: id(origin.projectId) };

  return {
    projects: {
      inspectFolder: (folder: EntryRef) => host((c) => c.InspectFolder({ folder })),
      create: (draft: ProjectDraft) => host((c) => c.CreateProject({ ...draft, id: id(draft.id) })),
      list: () => host((c) => c.ListProjects()),
      get: (projectId: string) => host((c) => c.GetProject({ projectId: id(projectId) })),
      rename: (projectId: string, name: string) =>
        host((c) => c.RenameProject({ projectId: id(projectId), name })),
      setIcon: (projectId: string, icon: ProjectIcon) =>
        host((c) => c.SetProjectIcon({ projectId: id(projectId), icon })),
      remove: (projectId: string, discard: ReadonlyArray<string>) =>
        host((c) => c.DeleteProject({ projectId: id(projectId), discard: discard.map(chat) })),
      changeFolder: (projectId: string, folder: EntryRef) =>
        host((c) => c.ChangeProjectFolder({ projectId: id(projectId), folder })),
    },
    notes: {
      folder: (projectId: string) => host((c) => c.GetNotesFolder({ projectId: id(projectId) })),
      setFolder: (projectId: string, folder: EntryRef | null) =>
        host((c) => c.SetNotesFolder({ projectId: id(projectId), folder })),
      save: (origin: NoteOrigin, title: string, text: string) =>
        host((c) => c.SaveNote({ origin: noteOrigin(origin), title, text })),
    },
    entries: {
      list: (projectId: string, directory: EntryRef | null) =>
        host((c) => c.ListEntries({ projectId: id(projectId), directory })),
      create: (projectId: string, directory: EntryRef, name: string, kind: CreatableKind) =>
        host((c) => c.CreateEntry({ projectId: id(projectId), directory, name, kind })),
      addFile: (projectId: string, directory: EntryRef, name: string, content: Uint8Array) =>
        host((c) => c.AddFile({ projectId: id(projectId), directory, name, content })),
      importFile: (projectId: string, directory: EntryRef, { path, signal, onCopied }: ImportRequest) =>
        host(
          (c) =>
            c.ImportFile({ projectId: id(projectId), directory, file: EntryId.make(path) }).pipe(
              Stream.tap((event) =>
                Effect.sync(() => {
                  if (event._tag === "Copying") onCopied(event.copied);
                }),
              ),
              Stream.runFold(
                () => "",
                (imported, event) => (event._tag === "Imported" ? event.path : imported),
              ),
            ),
          { signal },
        ),
      rename: (projectId: string, entry: EntryRef, sourceKey: SourceKey, name: string) =>
        host((c) => c.RenameEntry({ projectId: id(projectId), entry, sourceKey, name })),
      move: (projectId: string, directory: EntryRef, entries: ReadonlyArray<EntryIdentity>, into: EntryRef) =>
        host((c) => c.MoveEntries({ projectId: id(projectId), directory, entries, into })),
      paste: (projectId: string, directory: EntryRef, entries: ReadonlyArray<EntryRef>) =>
        host((c) => c.PasteEntries({ projectId: id(projectId), directory, entries })),
      trash: (projectId: string, directory: EntryRef, entries: ReadonlyArray<EntryIdentity>) =>
        host((c) => c.TrashEntries({ projectId: id(projectId), directory, entries })),
      search: (query: SearchQuery, projectId: string | null) =>
        host((c) => c.SearchEntries({ query, projectId: optionalId(projectId) })),
      filter: (projectId: string, directory: EntryRef | null, query: FilterQuery) =>
        host((c) => c.FilterEntries({ projectId: id(projectId), directory, query })),
      presentProperties: (projectId: string, directory: EntryRef | null, scope: FilterScope) =>
        host((c) => c.ListPresentProperties({ projectId: id(projectId), directory, scope })),
      propertyValues: (projectId: string, directory: EntryRef | null, query: ValueQuery) =>
        host((c) => c.ListPropertyValues({ projectId: id(projectId), directory, query })),
      watch: (projectId: string, onChange: (change: EntryChange) => void) =>
        watch("Entries", (c) => c.WatchEntries({ projectId: id(projectId) }), onChange),
      locate: (ref: EntryRef) => host((c) => c.LocateEntry({ ref })),
      ignorePatterns: () => host((c) => c.GetIgnorePatterns()),
      setIgnorePatterns: (patterns: ReadonlyArray<string>) => host((c) => c.SetIgnorePatterns({ patterns })),
    },
    favorites: {
      list: (projectId: string) => host((c) => c.ListFavorites({ projectId: id(projectId) })),
      add: (projectId: string, target: Reference) =>
        host((c) => c.AddFavorite({ projectId: id(projectId), target })),
      remove: (projectId: string, target: Reference) =>
        host((c) => c.RemoveFavorite({ projectId: id(projectId), target })),
      watch: (projectId: string, onFavorites: (favorites: ReadonlyArray<Favorite>) => void) =>
        watch("Favorites", (c) => c.WatchFavorites({ projectId: id(projectId) }), onFavorites),
    },
    references: {
      search: (
        query: string,
        projectId: string | null,
        includeHidden: boolean,
        relativeTo: LinkBase | null,
      ) =>
        host((c) =>
          c.SearchReferences({
            query,
            projectId: optionalId(projectId),
            includeHidden,
            relativeTo: relativeTo && linkBase(relativeTo),
          }),
        ),
      resolve: (base: LinkBase, path: string) => host((c) => c.ResolveLink({ base: linkBase(base), path })),
      rebase: (text: string, base: LinkBase, projectId: string) =>
        host((c) => c.RebaseLinks({ text, base: linkBase(base), projectId: id(projectId) })),
      load: (base: LinkBase, target: EntryTarget) =>
        host((c) =>
          Effect.gen(function* () {
            const ref =
              target._tag === "Entry"
                ? target.ref
                : yield* c.ResolveLink({ base: linkBase(base), path: target.path });
            const located = yield* c.LocateEntry({ ref });
            const { entry, location } = located;
            const source =
              entry.kind === "file" && location
                ? yield* c.GetFileSource({ projectId: location.project, file: entry.ref })
                : null;
            return {
              ...located,
              ...(source && { entry: { ...entry, fileId: source.fileId }, token: source.token }),
              source,
            } satisfies LinkedEntry;
          }).pipe(
            Effect.catchTags({
              NotAFile: unavailable,
              OutsideProject: unavailable,
              ProjectNotFound: unavailable,
              SourceUnavailable: unavailable,
              SourceError: unavailable,
              PathNotFound: unavailable,
            }),
          ),
        ),
    },
    links: {
      watch: (onUpdate: (update: LinkUpdate) => void) =>
        watch("Link updates", (c) => c.WatchLinkUpdates(), onUpdate),
    },
    media: {
      list: (projectId: string, directory: EntryRef | null) =>
        host((c) => c.ListMedia({ projectId: id(projectId), directory })),
      process: (
        projectId: string,
        directory: EntryRef,
        onUpdates: (updates: ReadonlyArray<MediaUpdate>) => void,
      ) => watch("Media", (c) => c.ProcessMedia({ projectId: id(projectId), directory }), onUpdates),
    },
    files: {
      source: (projectId: string, file: EntryRef) =>
        host((c) => c.GetFileSource({ projectId: id(projectId), file })),
      details: (projectId: string, file: EntryRef) =>
        host((c) => c.GetFileDetails({ projectId: id(projectId), file })),
      write: (projectId: string, file: EntryRef, content: Uint8Array, base: FileVersion) =>
        host((c) => c.WriteFile({ projectId: id(projectId), file, content, base })),
    },
    agents: {
      providers: () => host((c) => c.ListAgentProviders()),
      prepare: () => host((c) => c.PrepareAgentProviders()),
      install: (provider: AgentProviderId) => host((c) => c.InstallAgentProvider({ provider })),
      signIn: (provider: AgentProviderId) => host((c) => c.SignInAgentProvider({ provider })),
      hasUpdate: (provider: AgentProviderId) => host((c) => c.CheckAgentProviderUpdate({ provider })),
      update: (provider: AgentProviderId) => host((c) => c.UpdateAgentProvider({ provider })),
      cancelSetup: (provider: AgentProviderId) => host((c) => c.CancelAgentProviderSetup({ provider })),
      usage: () => host((c) => c.GetAgentUsage()),
      watchUsage: (onUsage: (usage: ReadonlyArray<AgentProviderUsage>) => void) =>
        watch("Agent usage", (c) => c.WatchAgentUsage(), onUsage),
      usageHistory: () => host((c) => c.GetUsageHistory()),
    },
    worktrees: {
      options: (projectId: string) => host((c) => c.GetWorktreeOptions({ projectId: id(projectId) })),
      folders: () => host((c) => c.ListWorktreeFolders()),
      measure: (folder: EntryRef, signal: AbortSignal) =>
        host((c) => c.MeasureWorktreeFolder({ folder }), { signal }),
    },
    repositories: {
      watch: (
        projectId: string,
        directory: EntryRef,
        onRepository: (repository: Repository | null) => void,
      ) =>
        watch("Repository", (c) => c.WatchRepository({ projectId: id(projectId), directory }), onRepository),
      watchCommitted: (
        projectId: string,
        directory: EntryRef,
        onCommitted: (committed: boolean | null) => void,
      ) =>
        watch(
          "Committed state",
          (c) => c.WatchCommitted({ projectId: id(projectId), directory }),
          onCommitted,
        ),
      list: (projectId: string) => host((c) => c.ListRepositories({ projectId: id(projectId) })),
    },
    comparisons: {
      watch: (
        projectId: string,
        directory: EntryRef,
        onComparison: (comparison: Comparison | null) => void,
      ) =>
        watch("Comparison", (c) => c.WatchComparison({ projectId: id(projectId), directory }), onComparison),
      diff: (projectId: string, directory: EntryRef, file: EntryRef, from: string, signal: AbortSignal) =>
        host((c) => c.GetFileDiff({ projectId: id(projectId), directory, file, from }), { signal }),
    },
    pullRequests: {
      list: (projectId: string) => host((c) => c.ListPullRequests({ projectId: id(projectId) })),
      details: (chatId: string, number: number) =>
        host((c) => c.GetPullRequestDetails({ chatId: chat(chatId), number })),
      merge: (chatId: string, choice: MergeChoice) =>
        host((c) => c.MergePullRequest({ ...choice, chatId: chat(chatId) })),
      watch: (onChange: () => void) => watch("Pull requests", (c) => c.WatchPullRequests(), onChange),
    },
    git: {
      status: () => host((c) => c.GetGitStatus()),
      install: () => host((c) => c.InstallGit()),
    },
    clis: {
      status: (cli: CliId) => host((c) => c.GetCliStatus({ cli })),
      install: (cli: CliId) => host((c) => c.InstallCli({ cli })),
      signIn: (cli: CliId, onCode: (code: DeviceCode) => void) =>
        host((c) => Stream.runForEach(c.SignInCli({ cli }), (code) => Effect.sync(() => onCode(code)))),
      cancelSetup: (cli: CliId) => host((c) => c.CancelCliSetup({ cli })),
    },
    cloudflare: {
      signOut: () => host((c) => c.SignOutOfCloudflare()),
    },
    starchive: {
      status: () => host((c) => c.GetStarchiveStatus()),
      signIn: () => host((c) => c.SignInToStarchive()),
      cancelSignIn: () => host((c) => c.CancelStarchiveSignIn()),
      signOut: () => host((c) => c.SignOutOfStarchive()),
    },
    mcpServers: {
      status: (server: McpServerId) => host((c) => c.GetMcpServerStatus({ server })),
      signIn: (server: McpServerId) => host((c) => c.SignInToMcpServer({ server })),
      cancelSignIn: (server: McpServerId) => host((c) => c.CancelMcpServerSignIn({ server })),
      signOut: (server: McpServerId) => host((c) => c.SignOutOfMcpServer({ server })),
    },
    chats: {
      list: () => host((c) => c.ListChats()),
      get: (chatId: string) => host((c) => c.GetChat({ chatId: chat(chatId) })),
      start: (projectId: string, prompt: ChatPrompt, model: ModelChoice, base: string | null) =>
        host((c) => c.StartChat({ projectId: id(projectId), prompt, model, base })),
      access: () => host((c) => c.GetAgentAccess()),
      setAccess: (access: AgentAccess) => host((c) => c.SetAgentAccess({ access })),
      suggestionsEnabled: () => host((c) => c.GetMessageSuggestionsEnabled()),
      setSuggestionsEnabled: (enabled: boolean) => host((c) => c.SetMessageSuggestionsEnabled({ enabled })),
      naming: () => host((c) => c.GetChatNaming()),
      setNaming: (naming: ChatNaming) => host((c) => c.SetChatNaming({ naming })),
      watchNamingFailure: (onChange: (failure: ChatNamingFailure | null) => void) =>
        watch("Chat naming", (c) => c.WatchChatNamingFailure(), onChange),
      answerApproval: (chatId: string, approvalId: string, answer: ApprovalAnswer) =>
        host((c) => c.AnswerApproval({ chatId: chat(chatId), approvalId, answer })),
      provideSecrets: (chatId: string, { id, secrets, allowRepeats }: SecretSubmission) =>
        host((c) =>
          c.ProvideSecrets({
            chatId: chat(chatId),
            approvalId: id,
            allowRepeats,
            secrets: secrets.map((secret) => (secret === null ? null : Redacted.make(secret))),
          }),
        ),
      answerQuestions: (chatId: string, approvalId: string, answers: QuestionAnswers) =>
        host((c) => c.AnswerQuestions({ chatId: chat(chatId), approvalId, answers })),
      stopProcess: (chatId: string, processId: string) =>
        host((c) => c.StopProcess({ chatId: chat(chatId), processId })),
      dismissProcess: (chatId: string, processId: string) =>
        host((c) => c.DismissProcess({ chatId: chat(chatId), processId })),
      processOutput: (chatId: string, processId: string) =>
        host((c) => c.GetProcessOutput({ chatId: chat(chatId), processId })),
      hasRunningProcesses: (chatIds: ReadonlyArray<string>) =>
        host((c) => c.HasRunningProcesses({ chatIds: chatIds.map(chat) })),
      send: (chatId: string, prompt: ChatPrompt, model: ModelChoice, steer: boolean) =>
        host((c) => c.SendMessage({ chatId: chat(chatId), prompt, model, steer })),
      sendQueued: (chatId: string, messageId: string) =>
        host((c) => c.SendQueuedMessage({ chatId: chat(chatId), messageId })),
      removeQueued: (chatId: string, messageId: string) =>
        host((c) => c.RemoveQueuedMessage({ chatId: chat(chatId), messageId })),
      edit: (chatId: string, messageId: string, prompt: ChatPrompt, model: ModelChoice) =>
        host((c) => c.EditMessage({ chatId: chat(chatId), messageId, prompt, model })),
      rewind: (chatId: string, messageId: string) =>
        host((c) => c.RewindChat({ chatId: chat(chatId), messageId })),
      resumeQueue: (chatId: string) => host((c) => c.ResumeQueue({ chatId: chat(chatId) })),
      rename: (chatId: string, title: string) => host((c) => c.RenameChat({ chatId: chat(chatId), title })),
      stop: (chatId: string) => host((c) => c.StopReply({ chatId: chat(chatId) })),
      retrySetup: (chatId: string) => host((c) => c.RetrySetup({ chatId: chat(chatId) })),
      continueReply: (chatId: string) => host((c) => c.ContinueReply({ chatId: chat(chatId) })),
      continueFresh: (chatId: string) => host((c) => c.ContinueFresh({ chatId: chat(chatId) })),
      compact: (chatId: string) => host((c) => c.CompactChat({ chatId: chat(chatId) })),
      findUnsaved: (chatIds: ReadonlyArray<string>) =>
        host((c) => c.FindUnsavedChats({ chatIds: chatIds.map(chat) })),
      remove: (chatIds: ReadonlyArray<string>, discard: ReadonlyArray<string>) =>
        host((c) => c.DeleteChats({ chatIds: chatIds.map(chat), discard: discard.map(chat) })),
      file: (chatId: string, file: FileId) => host((c) => c.GetChatFile({ chatId: chat(chatId), file })),
      locateFile: (chatId: string, file: FileId) =>
        host((c) => c.LocateChatFile({ chatId: chat(chatId), file })),
      saveFile: (chatId: string, file: FileId, name: string, directory: EntryRef) =>
        host((c) => c.SaveChatFile({ chatId: chat(chatId), file, name, directory })),
      exportMessage: (chatId: string, messageId: string, projectId: string, directory: EntryRef) =>
        host((c) =>
          c.ExportMessage({ chatId: chat(chatId), messageId, projectId: id(projectId), directory }),
        ),
      edits: (chatId: string, messageId: string, file: EntryRef) =>
        host((c) => c.GetChatEdits({ chatId: chat(chatId), messageId, file })),
      markRead: (chatIds: ReadonlyArray<string>) =>
        host((c) => c.MarkChatsRead({ chatIds: chatIds.map(chat) })),
      watchList: (onChange: () => void) => watch("Chats", (c) => c.WatchChats(), onChange),
      watch: (chatId: string, historyRevision: number | null, onEvent: (event: ChatEvent) => void) =>
        watch("Chat", (c) => c.WatchChat({ chatId: chat(chatId), historyRevision }), onEvent),
    },
    shell: {
      pickDirectory: () => shell((c) => c.PickDirectory()),
      suggestFolders: () => shell((c) => c.SuggestFolders()),
      showInFileManager: (entry: EntryRef) => shell((c) => c.ShowInFileManager({ entry })),
      openInDefaultApp: (entry: EntryRef) => shell((c) => c.OpenInDefaultApp({ entry })),
      copyImage: (entry: EntryRef) => shell((c) => c.CopyImage({ entry })),
      copyEntries: (entries: readonly [EntryRef, ...Array<EntryRef>]) =>
        shell((c) => c.CopyEntries({ entries })),
      readClipboardEntries: () => shell((c) => c.ReadClipboardEntries()),
      renderPage: (request: PageRequest) => shell((c) => c.RenderPage(request)),
      copyPage: (request: PageRequest) => shell((c) => c.CopyPage(request)),
    },
    disk: {
      usage: async () => {
        const [files, database] = await Promise.all([
          shell((c) => c.GetAppDataUsage()),
          host((c) => c.GetDatabaseUsage()),
        ]);
        return diskUsageOf(files, database);
      },
      clearRenditions: () => shell((c) => c.ClearRenditions()),
    },
    updates: {
      watch: () => shell((c) => Stream.toAsyncIterableEffect(c.WatchUpdater())),
      check: () => shell((c) => c.CheckForUpdates()),
      download: () => shell((c) => c.DownloadUpdate()),
      restart: (wait: boolean) => shell((c) => c.RestartToUpdate({ wait })),
      changes: (since: string) => shell((c) => c.GetUpdateChanges({ since })),
    },
    departure: {
      watch: () => shell((c) => Stream.toAsyncIterableEffect(c.WatchDeparture())),
      cancel: () => shell((c) => c.CancelDeparture()),
    },
  };
};

export type StarlightClient = ReturnType<typeof createClient>;
