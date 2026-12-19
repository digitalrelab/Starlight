import { type Actor, HostRpcs } from "@starlight/contracts";
import {
  AgentProviders,
  ChatFiles,
  Chats,
  ChatTitles,
  Clis,
  CloudflareCli,
  Comparisons,
  CurrentActor,
  DatabaseMeter,
  Entries,
  EntrySearch,
  Favorites,
  Files,
  Git,
  IgnoreRules,
  Links,
  MediaLibrary,
  MessageExports,
  MessageSuggestions,
  Notes,
  NotesFolders,
  Projects,
  PullRequests,
  References,
  Repositories,
  McpServers,
  Starchive,
  Usage,
  Worktrees,
} from "@starlight/core";
import { Effect, Layer, Option } from "effect";
import { RpcServer } from "effect/rpc";

const HandlersLive = HostRpcs.toLayer(
  Effect.gen(function* () {
    const projects = yield* Projects;
    const entries = yield* Entries;
    const favorites = yield* Favorites;
    const files = yield* Files;
    const media = yield* MediaLibrary;
    const agentProviders = yield* AgentProviders;
    const chatFiles = yield* ChatFiles;
    const chats = yield* Chats;
    const chatTitles = yield* ChatTitles;
    const ignoreRules = yield* IgnoreRules;
    const links = yield* Links;
    const messageExports = yield* MessageExports;
    const messageSuggestions = yield* MessageSuggestions;
    const notes = yield* Notes;
    const notesFolders = yield* NotesFolders;
    const references = yield* References;
    const entrySearch = yield* EntrySearch;
    const usage = yield* Usage;
    const databaseMeter = yield* DatabaseMeter;
    const repositories = yield* Repositories;
    const comparisons = yield* Comparisons;
    const pullRequests = yield* PullRequests;
    const git = yield* Git;
    const clis = yield* Clis;
    const cloudflare = yield* CloudflareCli;
    const starchive = yield* Starchive;
    const mcpServers = yield* McpServers;
    const worktrees = yield* Worktrees;
    return HostRpcs.of({
      InspectFolder: ({ folder }) => projects.inspectFolder(folder),
      CreateProject: projects.create,
      ListProjects: () => projects.list,
      GetProject: ({ projectId }) => projects.get(projectId),
      RenameProject: ({ projectId, name }) => projects.rename(projectId, name),
      SetProjectIcon: ({ projectId, icon }) => projects.setIcon(projectId, icon),
      DeleteProject: ({ projectId, discard }) => chats.removeProject(projectId, discard),
      ChangeProjectFolder: ({ projectId, folder }) => projects.changeFolder(projectId, folder),
      GetNotesFolder: ({ projectId }) => notesFolders.get(projectId),
      SetNotesFolder: ({ projectId, folder }) => notesFolders.set(projectId, folder),
      SaveNote: ({ origin, title, text }) => notes.save(origin, title, text),
      ListEntries: ({ projectId, directory }) => entries.list(projectId, directory),
      CreateEntry: ({ projectId, directory, name, kind }) => entries.create(projectId, directory, name, kind),
      AddFile: ({ projectId, directory, name, content }) =>
        entries.addFile(projectId, directory, name, content),
      ImportFile: ({ projectId, directory, file }) => entries.importFile(projectId, directory, file),
      RenameEntry: ({ projectId, entry, sourceKey, name }) =>
        entries.rename(projectId, entry, sourceKey, name),
      MoveEntries: ({ projectId, directory, entries: moving, into }) =>
        entries.move(projectId, directory, moving, into),
      PasteEntries: ({ projectId, directory, entries: pasting }) =>
        entries.paste(projectId, directory, pasting),
      TrashEntries: ({ projectId, directory, entries: trashing }) =>
        entries.trash(projectId, directory, trashing),
      WatchEntries: ({ projectId }) => entries.watch(projectId),
      ListMedia: ({ projectId, directory }) => media.list(projectId, directory),
      ProcessMedia: ({ projectId, directory }) => media.process(projectId, directory),
      GetFileSource: ({ projectId, file }) => files.source(projectId, file),
      SearchReferences: ({ query, projectId, includeHidden, relativeTo }) =>
        references.search(query, projectId, includeHidden, relativeTo),
      SearchEntries: ({ query, projectId }) => entrySearch.search(query, projectId),
      FilterEntries: ({ projectId, directory, query }) => entrySearch.filter(projectId, directory, query),
      ListPresentProperties: ({ projectId, directory, scope }) =>
        entrySearch.presentProperties(projectId, directory, scope),
      ListPropertyValues: ({ projectId, directory, query }) =>
        entrySearch.propertyValues(projectId, directory, query),
      LocateEntry: ({ ref }) => references.locate(ref),
      GetIgnorePatterns: () => ignoreRules.patterns,
      SetIgnorePatterns: ({ patterns }) => ignoreRules.replace(patterns),
      ResolveLink: ({ base, path }) => references.resolve(base, path),
      RebaseLinks: ({ text, base, projectId }) => references.rebase(text, base, projectId),
      WatchLinkUpdates: () => links.updates,
      GetFileDetails: ({ projectId, file }) => files.details(projectId, file),
      WriteFile: ({ projectId, file, content, base }) => files.write(projectId, file, content, base),
      ListFavorites: ({ projectId }) => favorites.list(projectId),
      AddFavorite: ({ projectId, target }) => favorites.add(projectId, target),
      RemoveFavorite: ({ projectId, target }) => favorites.remove(projectId, target),
      WatchFavorites: ({ projectId }) => favorites.watch(projectId),
      ListAgentProviders: () => agentProviders.list,
      PrepareAgentProviders: () => agentProviders.prepare,
      InstallAgentProvider: ({ provider }) => agentProviders.install(provider),
      SignInAgentProvider: ({ provider }) => agentProviders.signIn(provider),
      CheckAgentProviderUpdate: ({ provider }) => agentProviders.hasUpdate(provider),
      UpdateAgentProvider: ({ provider }) => agentProviders.update(provider),
      CancelAgentProviderSetup: ({ provider }) => agentProviders.cancelSetup(provider),
      GetAgentUsage: () => usage.read,
      WatchAgentUsage: () => usage.reads,
      GetUsageHistory: () => usage.history,
      GetDatabaseUsage: () => databaseMeter.measure,
      WatchRepository: ({ projectId, directory }) => repositories.watch(projectId, directory),
      WatchCommitted: ({ projectId, directory }) => repositories.watchCommitted(projectId, directory),
      ListRepositories: ({ projectId }) => repositories.list(projectId),
      WatchComparison: ({ projectId, directory }) => comparisons.watch(projectId, directory),
      GetFileDiff: ({ projectId, directory, file, from }) =>
        comparisons.diff(projectId, directory, file, from),
      ListPullRequests: ({ projectId }) => pullRequests.list(projectId),
      GetPullRequestDetails: ({ chatId, number }) => pullRequests.details(chatId, number),
      MergePullRequest: pullRequests.merge,
      WatchPullRequests: () => pullRequests.changes,
      GetWorktreeOptions: ({ projectId }) => worktrees.options(projectId),
      ListWorktreeFolders: () => worktrees.folders,
      MeasureWorktreeFolder: ({ folder }) => Effect.map(worktrees.measure(folder), Option.getOrNull),
      GetGitStatus: () => git.status,
      InstallGit: () => git.install,
      GetCliStatus: ({ cli }) => clis[cli].status,
      InstallCli: ({ cli }) => clis[cli].install,
      SignInCli: ({ cli }) => clis[cli].signIn,
      CancelCliSetup: ({ cli }) => clis[cli].cancelSetup,
      SignOutOfCloudflare: () => cloudflare.signOut,
      GetStarchiveStatus: () => starchive.status,
      SignInToStarchive: () => starchive.signIn,
      CancelStarchiveSignIn: () => starchive.cancelSignIn,
      SignOutOfStarchive: () => starchive.signOut,
      GetMcpServerStatus: ({ server }) => mcpServers.status(server),
      SignInToMcpServer: ({ server }) => mcpServers.signIn(server),
      CancelMcpServerSignIn: ({ server }) => mcpServers.cancelSignIn(server),
      SignOutOfMcpServer: ({ server }) => mcpServers.signOut(server),
      ListChats: () => chats.list,
      GetChat: ({ chatId }) => chats.get(chatId),
      StartChat: ({ projectId, prompt, model, base }) => chats.start(projectId, prompt, model, base),
      GetAgentAccess: () => chats.access,
      SetAgentAccess: ({ access }) => chats.setAccess(access),
      GetChatNaming: () => chatTitles.naming,
      SetChatNaming: ({ naming }) => chatTitles.setNaming(naming),
      WatchChatNamingFailure: () => chatTitles.failureChanges,
      GetMessageSuggestionsEnabled: () => messageSuggestions.enabled,
      SetMessageSuggestionsEnabled: ({ enabled }) => messageSuggestions.setEnabled(enabled),
      AnswerApproval: ({ chatId, approvalId, answer }) => chats.answerApproval(chatId, approvalId, answer),
      ProvideSecrets: ({ chatId, approvalId, secrets, allowRepeats }) =>
        chats.provideSecrets(chatId, approvalId, secrets, allowRepeats),
      AnswerQuestions: ({ chatId, approvalId, answers }) =>
        chats.answerQuestions(chatId, approvalId, answers),
      StopProcess: ({ chatId, processId }) => chats.stopProcess(chatId, processId),
      DismissProcess: ({ chatId, processId }) => chats.dismissProcess(chatId, processId),
      GetProcessOutput: ({ chatId, processId }) => chats.processOutput(chatId, processId),
      HasRunningProcesses: ({ chatIds }) => chats.hasRunningProcesses(chatIds),
      SendMessage: ({ chatId, prompt, model, steer }) => chats.send(chatId, prompt, model, steer),
      SendQueuedMessage: ({ chatId, messageId }) => chats.sendQueued(chatId, messageId),
      EditMessage: ({ chatId, messageId, prompt, model }) => chats.edit(chatId, messageId, prompt, model),
      RewindChat: ({ chatId, messageId }) => chats.rewind(chatId, messageId),
      RemoveQueuedMessage: ({ chatId, messageId }) => chats.removeQueued(chatId, messageId),
      ResumeQueue: ({ chatId }) => chats.resumeQueue(chatId),
      RenameChat: ({ chatId, title }) => chats.rename(chatId, title),
      StopReply: ({ chatId }) => chats.stop(chatId),
      RetrySetup: ({ chatId }) => chats.retrySetup(chatId),
      ContinueReply: ({ chatId }) => chats.continueReply(chatId),
      ContinueFresh: ({ chatId }) => chats.continueFresh(chatId),
      CompactChat: ({ chatId }) => chats.compact(chatId),
      FindUnsavedChats: ({ chatIds }) => chats.findUnsaved(chatIds),
      DeleteChats: ({ chatIds, discard }) => chats.remove(chatIds, discard),
      GetChatFile: ({ chatId, file }) => chatFiles.source(chatId, file),
      LocateChatFile: ({ chatId, file }) => chatFiles.locate(chatId, file),
      SaveChatFile: ({ chatId, file, name, directory }) =>
        chatFiles.saveTo(chatId, { file, name }, directory),
      ExportMessage: ({ chatId, messageId, projectId, directory }) =>
        messageExports.exportTo(chatId, messageId, projectId, directory),
      GetChatEdits: ({ chatId, messageId, file }) => chats.edits(chatId, messageId, file),
      MarkChatsRead: ({ chatIds }) => chats.markRead(chatIds),
      WatchChats: () => chats.listChanges,
      WatchChat: ({ chatId, historyRevision }) => chats.watch(chatId, historyRevision),
    });
  }),
);

export const HostServerLive = (actor: Actor) =>
  RpcServer.layer(HostRpcs).pipe(
    Layer.provide(HandlersLive),
    Layer.provide(Layer.succeed(CurrentActor)(actor)),
  );
