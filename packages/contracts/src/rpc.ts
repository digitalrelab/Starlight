import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { AgentAccess, ApprovalAnswer, ProvidedSecrets, QuestionAnswers } from "./access.ts";
import {
  AgentProvider,
  AgentProviderId,
  AgentProviderUsage,
  ModelChoice,
  ProviderSetupFailed,
  UsageHistory,
} from "./agent.ts";
import {
  Chat,
  ChatBusy,
  ChatDetail,
  ChatEvent,
  ChatId,
  ChatFileError,
  ChatNaming,
  ChatNamingFailure,
  ChatNotFound,
  ChatPrompt,
  ChatPromptError,
  ChatSendError,
  ChatSummary,
  ModelUnavailable,
  RemovedChats,
  RewindFailed,
} from "./chat.ts";
import { CliId, CliStatus, DeviceCode } from "./cli.ts";
import { Comparison, ComparisonFailed, ObjectId } from "./comparison.ts";
import { FileDiff, Hunk } from "./diff.ts";
import { AppDataUsage, DatabaseUsage } from "./disk.ts";
import { DepartureState } from "./lifecycle.ts";
import { LinkUpdate } from "./link-update.ts";
import { LocatedEntry } from "./location.ts";
import { LinkBase, Reference } from "./reference.ts";
import {
  CreatableKind,
  EntryChange,
  EntryIdentity,
  ImportEvent,
  Listing,
  MoveOutcome,
  PasteOutcome,
  TrashOutcome,
} from "./entry.ts";
import {
  DirectoryError,
  ImportError,
  FileError,
  MoveError,
  NamingError,
  ProjectFolderError,
  WriteError,
  SourceError,
  SourceUnavailable,
  PathNotFound,
  ProjectNotFound,
  SetupFailed,
} from "./errors.ts";
import { Favorite, FavoriteError } from "./favorite.ts";
import { FilteredPage, FilterQuery, FilterScope, ValueQuery } from "./filter.ts";
import { GitStatus } from "./git.ts";
import { NoteOrigin, NotesFolder } from "./notes.ts";
import { EntryId, EntryRef, FileId, ProjectId, SourceKey } from "./ids.ts";
import { IgnorePattern } from "./ignore.ts";
import { FileDetails, FileSource, FileVersion, Media, MediaUpdate } from "./media.ts";
import { PageExportFailed, PageRequest } from "./page.ts";
import { PropertyKey, PropertyValue } from "./property.ts";
import {
  ChatPullRequest,
  MergeFailed,
  MergeRequest,
  PullRequestDetails,
  PullRequestDetailsUnavailable,
  PullRequestsUnavailable,
} from "./pull-request.ts";
import { ProjectRepository, Repository } from "./repository.ts";
import { EntryMatch, ReferenceMatch, SearchQuery } from "./search.ts";
import { McpServerId, McpServerStatus } from "./mcp.ts";
import { StarchiveStatus } from "./starchive.ts";
import { UpdateChanges, UpdaterState } from "./update.ts";
import { ProcessOutput } from "./process.ts";
import { NewProject, Project, ProjectIcon } from "./project.ts";
import { ProjectCandidate } from "./project-candidate.ts";
import { SuggestedFolder } from "./suggested-folder.ts";
import { WorktreeBase, WorktreeFolder, WorktreeOptions } from "./worktree.ts";

const DirectoryRequest = { projectId: ProjectId, directory: Schema.NullOr(EntryRef) };

export class HostRpcs extends RpcGroup.make(
  Rpc.make("InspectFolder", {
    payload: { folder: EntryRef },
    success: ProjectCandidate,
    error: ProjectFolderError,
  }),
  Rpc.make("CreateProject", {
    payload: NewProject,
    success: Project,
    error: ProjectFolderError,
  }),
  Rpc.make("ListProjects", {
    success: Schema.Array(Project),
  }),
  Rpc.make("GetProject", {
    payload: { projectId: ProjectId },
    success: Project,
    error: ProjectNotFound,
  }),
  Rpc.make("RenameProject", {
    payload: { projectId: ProjectId, name: Schema.NonEmptyString },
    success: Project,
    error: ProjectNotFound,
  }),
  Rpc.make("SetProjectIcon", {
    payload: { projectId: ProjectId, icon: ProjectIcon },
    success: Project,
    error: ProjectNotFound,
  }),
  Rpc.make("DeleteProject", {
    payload: { projectId: ProjectId, discard: Schema.Array(ChatId) },
    success: RemovedChats,
    error: ProjectNotFound,
  }),
  Rpc.make("ChangeProjectFolder", {
    payload: { projectId: ProjectId, folder: EntryRef },
    success: Project,
    error: Schema.Union([ProjectNotFound, ProjectFolderError]),
  }),
  Rpc.make("GetNotesFolder", {
    payload: { projectId: ProjectId },
    success: Schema.NullOr(NotesFolder),
    error: ProjectNotFound,
  }),
  Rpc.make("SetNotesFolder", {
    payload: { projectId: ProjectId, folder: Schema.NullOr(EntryRef) },
    success: Schema.NullOr(NotesFolder),
    error: DirectoryError,
  }),
  Rpc.make("ListEntries", {
    payload: DirectoryRequest,
    success: Listing,
    error: DirectoryError,
  }),
  Rpc.make("CreateEntry", {
    payload: { projectId: ProjectId, directory: EntryRef, name: Schema.NonEmptyString, kind: CreatableKind },
    success: EntryRef,
    error: NamingError,
  }),
  Rpc.make("AddFile", {
    payload: {
      projectId: ProjectId,
      directory: EntryRef,
      name: Schema.NonEmptyString,
      content: Schema.Uint8Array,
    },
    success: EntryRef,
    error: NamingError,
  }),
  Rpc.make("ImportFile", {
    payload: { projectId: ProjectId, directory: EntryRef, file: EntryId },
    success: ImportEvent,
    error: ImportError,
    stream: true,
  }),
  Rpc.make("RenameEntry", {
    payload: { projectId: ProjectId, entry: EntryRef, sourceKey: SourceKey, name: Schema.NonEmptyString },
    success: EntryRef,
    error: NamingError,
  }),
  Rpc.make("MoveEntries", {
    payload: {
      projectId: ProjectId,
      directory: EntryRef,
      entries: Schema.Array(EntryIdentity),
      into: EntryRef,
    },
    success: MoveOutcome,
    error: MoveError,
  }),
  Rpc.make("PasteEntries", {
    payload: { projectId: ProjectId, directory: EntryRef, entries: Schema.Array(EntryRef) },
    success: PasteOutcome,
    error: DirectoryError,
  }),
  Rpc.make("TrashEntries", {
    payload: { projectId: ProjectId, directory: EntryRef, entries: Schema.Array(EntryIdentity) },
    success: TrashOutcome,
    error: NamingError,
  }),
  Rpc.make("ListMedia", {
    payload: DirectoryRequest,
    success: Schema.Array(Media),
    error: DirectoryError,
  }),
  Rpc.make("ProcessMedia", {
    payload: DirectoryRequest,
    success: Schema.Array(MediaUpdate),
    error: DirectoryError,
    stream: true,
  }),
  Rpc.make("GetFileSource", {
    payload: { projectId: ProjectId, file: EntryRef },
    success: FileSource,
    error: FileError,
  }),
  Rpc.make("SearchReferences", {
    payload: {
      query: Schema.String,
      projectId: Schema.NullOr(ProjectId),
      includeHidden: Schema.Boolean,
      relativeTo: Schema.NullOr(LinkBase),
    },
    success: Schema.Array(ReferenceMatch),
  }),
  Rpc.make("SearchEntries", {
    payload: { query: SearchQuery, projectId: Schema.NullOr(ProjectId) },
    success: Schema.Array(EntryMatch),
  }),
  Rpc.make("FilterEntries", {
    payload: { ...DirectoryRequest, query: FilterQuery },
    success: FilteredPage,
    error: DirectoryError,
  }),
  Rpc.make("ListPresentProperties", {
    payload: { ...DirectoryRequest, scope: FilterScope },
    success: Schema.Array(PropertyKey),
    error: DirectoryError,
  }),
  Rpc.make("ListPropertyValues", {
    payload: { ...DirectoryRequest, query: ValueQuery },
    success: Schema.Array(PropertyValue),
    error: DirectoryError,
  }),
  Rpc.make("LocateEntry", {
    payload: { ref: EntryRef },
    success: LocatedEntry,
    error: Schema.Union([SourceUnavailable, SourceError]),
  }),
  Rpc.make("GetIgnorePatterns", {
    success: Schema.Array(IgnorePattern),
  }),
  Rpc.make("SetIgnorePatterns", {
    payload: { patterns: Schema.Array(IgnorePattern) },
    success: Schema.Array(IgnorePattern),
  }),
  Rpc.make("ResolveLink", {
    payload: { base: LinkBase, path: Schema.String },
    success: EntryRef,
    error: Schema.Union([ProjectNotFound, SourceUnavailable, SourceError, PathNotFound]),
  }),
  Rpc.make("RebaseLinks", {
    payload: { text: Schema.String, base: LinkBase, projectId: ProjectId },
    success: Schema.String,
    error: DirectoryError,
  }),
  Rpc.make("WatchLinkUpdates", {
    success: LinkUpdate,
    stream: true,
  }),
  Rpc.make("GetFileDetails", {
    payload: { projectId: ProjectId, file: EntryRef },
    success: FileDetails,
    error: FileError,
  }),
  Rpc.make("WriteFile", {
    payload: { projectId: ProjectId, file: EntryRef, content: Schema.Uint8Array, base: FileVersion },
    success: FileVersion,
    error: WriteError,
  }),
  Rpc.make("WatchEntries", {
    payload: { projectId: ProjectId },
    success: EntryChange,
    error: Schema.Union([ProjectNotFound, SourceUnavailable]),
    stream: true,
  }),
  Rpc.make("ListFavorites", {
    payload: { projectId: ProjectId },
    success: Schema.Array(Favorite),
    error: ProjectNotFound,
  }),
  Rpc.make("AddFavorite", {
    payload: { projectId: ProjectId, target: Reference },
    error: FavoriteError,
  }),
  Rpc.make("RemoveFavorite", {
    payload: { projectId: ProjectId, target: Reference },
  }),
  Rpc.make("WatchFavorites", {
    payload: { projectId: ProjectId },
    success: Schema.Array(Favorite),
    error: ProjectNotFound,
    stream: true,
  }),
  Rpc.make("ListAgentProviders", {
    success: Schema.Array(AgentProvider),
  }),
  Rpc.make("PrepareAgentProviders"),
  Rpc.make("InstallAgentProvider", {
    payload: { provider: AgentProviderId },
    error: ProviderSetupFailed,
  }),
  Rpc.make("SignInAgentProvider", {
    payload: { provider: AgentProviderId },
    error: ProviderSetupFailed,
  }),
  Rpc.make("CheckAgentProviderUpdate", {
    payload: { provider: AgentProviderId },
    success: Schema.Boolean,
  }),
  Rpc.make("UpdateAgentProvider", {
    payload: { provider: AgentProviderId },
    error: ProviderSetupFailed,
  }),
  Rpc.make("CancelAgentProviderSetup", {
    payload: { provider: AgentProviderId },
  }),
  Rpc.make("GetAgentUsage", {
    success: Schema.Array(AgentProviderUsage),
  }),
  Rpc.make("WatchAgentUsage", {
    success: Schema.Array(AgentProviderUsage),
    stream: true,
  }),
  Rpc.make("GetUsageHistory", {
    success: UsageHistory,
  }),
  Rpc.make("GetDatabaseUsage", {
    success: DatabaseUsage,
  }),
  Rpc.make("WatchRepository", {
    payload: { projectId: ProjectId, directory: EntryRef },
    success: Schema.NullOr(Repository),
    stream: true,
  }),
  Rpc.make("WatchCommitted", {
    payload: { projectId: ProjectId, directory: EntryRef },
    success: Schema.NullOr(Schema.Boolean),
    stream: true,
  }),
  Rpc.make("ListRepositories", {
    payload: { projectId: ProjectId },
    success: Schema.Array(ProjectRepository),
    error: ProjectNotFound,
  }),
  Rpc.make("WatchComparison", {
    payload: { projectId: ProjectId, directory: EntryRef },
    success: Schema.NullOr(Comparison),
    stream: true,
  }),
  Rpc.make("GetFileDiff", {
    payload: { projectId: ProjectId, directory: EntryRef, file: EntryRef, from: ObjectId },
    success: FileDiff,
    error: ComparisonFailed,
  }),
  Rpc.make("ListPullRequests", {
    payload: { projectId: ProjectId },
    success: Schema.Array(ChatPullRequest),
    error: PullRequestsUnavailable,
  }),
  Rpc.make("GetPullRequestDetails", {
    payload: { chatId: ChatId, number: Schema.Number },
    success: PullRequestDetails,
    error: PullRequestDetailsUnavailable,
  }),
  Rpc.make("MergePullRequest", {
    payload: MergeRequest,
    error: MergeFailed,
  }),
  Rpc.make("WatchPullRequests", {
    success: Schema.Void,
    stream: true,
  }),
  Rpc.make("GetWorktreeOptions", {
    payload: { projectId: ProjectId },
    success: WorktreeOptions,
    error: ProjectNotFound,
  }),
  Rpc.make("ListWorktreeFolders", {
    success: Schema.Array(WorktreeFolder),
  }),
  Rpc.make("MeasureWorktreeFolder", {
    payload: { folder: EntryRef },
    success: Schema.NullOr(Schema.Number),
  }),
  Rpc.make("GetGitStatus", {
    success: GitStatus,
  }),
  Rpc.make("InstallGit", {
    error: SetupFailed,
  }),
  Rpc.make("GetCliStatus", {
    payload: { cli: CliId },
    success: CliStatus,
  }),
  Rpc.make("InstallCli", {
    payload: { cli: CliId },
    error: SetupFailed,
  }),
  Rpc.make("SignInCli", {
    payload: { cli: CliId },
    success: DeviceCode,
    error: SetupFailed,
    stream: true,
  }),
  Rpc.make("CancelCliSetup", {
    payload: { cli: CliId },
  }),
  Rpc.make("SignOutOfCloudflare", {
    error: SetupFailed,
  }),
  Rpc.make("GetStarchiveStatus", {
    success: StarchiveStatus,
  }),
  Rpc.make("SignInToStarchive", {
    error: SetupFailed,
  }),
  Rpc.make("CancelStarchiveSignIn"),
  Rpc.make("SignOutOfStarchive", {
    error: SetupFailed,
  }),
  Rpc.make("GetMcpServerStatus", {
    payload: { server: McpServerId },
    success: McpServerStatus,
  }),
  Rpc.make("SignInToMcpServer", {
    payload: { server: McpServerId },
    error: SetupFailed,
  }),
  Rpc.make("CancelMcpServerSignIn", {
    payload: { server: McpServerId },
  }),
  Rpc.make("SignOutOfMcpServer", {
    payload: { server: McpServerId },
    error: SetupFailed,
  }),
  Rpc.make("ListChats", {
    success: Schema.Array(ChatSummary),
  }),
  Rpc.make("GetChat", {
    payload: { chatId: ChatId },
    success: ChatDetail,
    error: ChatNotFound,
  }),
  Rpc.make("StartChat", {
    payload: {
      projectId: ProjectId,
      prompt: ChatPrompt,
      model: ModelChoice,
      base: Schema.NullOr(WorktreeBase),
    },
    success: Chat,
    error: Schema.Union([ProjectNotFound, ModelUnavailable, ChatPromptError]),
  }),
  Rpc.make("GetAgentAccess", {
    success: AgentAccess,
  }),
  Rpc.make("SetAgentAccess", {
    payload: { access: AgentAccess },
  }),
  Rpc.make("GetChatNaming", {
    success: ChatNaming,
  }),
  Rpc.make("SetChatNaming", {
    payload: { naming: ChatNaming },
  }),
  Rpc.make("WatchChatNamingFailure", {
    success: Schema.NullOr(ChatNamingFailure),
    stream: true,
  }),
  Rpc.make("GetMessageSuggestionsEnabled", {
    success: Schema.Boolean,
  }),
  Rpc.make("SetMessageSuggestionsEnabled", {
    payload: { enabled: Schema.Boolean },
  }),
  Rpc.make("AnswerApproval", {
    payload: { chatId: ChatId, approvalId: Schema.String, answer: ApprovalAnswer },
  }),
  Rpc.make("ProvideSecrets", {
    payload: {
      chatId: ChatId,
      approvalId: Schema.String,
      secrets: ProvidedSecrets,
      allowRepeats: Schema.Boolean,
    },
  }),
  Rpc.make("AnswerQuestions", {
    payload: { chatId: ChatId, approvalId: Schema.String, answers: QuestionAnswers },
  }),
  Rpc.make("StopProcess", {
    payload: { chatId: ChatId, processId: Schema.String },
  }),
  Rpc.make("DismissProcess", {
    payload: { chatId: ChatId, processId: Schema.String },
  }),
  Rpc.make("GetProcessOutput", {
    payload: { chatId: ChatId, processId: Schema.String },
    success: Schema.NullOr(ProcessOutput),
  }),
  Rpc.make("HasRunningProcesses", {
    payload: { chatIds: Schema.Array(ChatId) },
    success: Schema.Boolean,
  }),
  Rpc.make("SendMessage", {
    payload: {
      chatId: ChatId,
      prompt: ChatPrompt,
      model: ModelChoice,
      steer: Schema.Boolean,
    },
    success: Chat,
    error: Schema.Union([ChatSendError, ChatPromptError]),
  }),
  Rpc.make("SendQueuedMessage", {
    payload: { chatId: ChatId, messageId: Schema.String },
    error: ChatSendError,
  }),
  Rpc.make("RemoveQueuedMessage", {
    payload: { chatId: ChatId, messageId: Schema.String },
    success: Schema.Boolean,
  }),
  Rpc.make("ResumeQueue", {
    payload: { chatId: ChatId },
    error: ChatSendError,
  }),
  Rpc.make("EditMessage", {
    payload: { chatId: ChatId, messageId: Schema.String, prompt: ChatPrompt, model: ModelChoice },
    error: Schema.Union([ChatSendError, ChatPromptError]),
  }),
  Rpc.make("RewindChat", {
    payload: { chatId: ChatId, messageId: Schema.String },
    error: Schema.Union([ChatNotFound, RewindFailed]),
  }),
  Rpc.make("RenameChat", {
    payload: { chatId: ChatId, title: Schema.NonEmptyString },
    success: Chat,
    error: ChatNotFound,
  }),
  Rpc.make("StopReply", {
    payload: { chatId: ChatId },
    error: ChatNotFound,
  }),
  Rpc.make("RetrySetup", {
    payload: { chatId: ChatId },
    error: Schema.Union([ChatSendError, ChatBusy]),
  }),
  Rpc.make("ContinueReply", {
    payload: { chatId: ChatId },
    error: Schema.Union([ChatSendError, ChatBusy]),
  }),
  Rpc.make("ContinueFresh", {
    payload: { chatId: ChatId },
    error: Schema.Union([ChatSendError, ChatBusy]),
  }),
  Rpc.make("CompactChat", {
    payload: { chatId: ChatId },
    error: Schema.Union([ChatSendError, ChatBusy]),
  }),
  Rpc.make("FindUnsavedChats", {
    payload: { chatIds: Schema.Array(ChatId) },
    success: Schema.Array(ChatId),
  }),
  Rpc.make("DeleteChats", {
    payload: { chatIds: Schema.Array(ChatId), discard: Schema.Array(ChatId) },
    success: RemovedChats,
  }),
  Rpc.make("GetChatFile", {
    payload: { chatId: ChatId, file: FileId },
    success: FileSource,
    error: ChatFileError,
  }),
  Rpc.make("LocateChatFile", {
    payload: { chatId: ChatId, file: FileId },
    success: EntryRef,
    error: ChatFileError,
  }),
  Rpc.make("SaveChatFile", {
    payload: { chatId: ChatId, file: FileId, name: Schema.String, directory: EntryRef },
    success: EntryRef,
    error: Schema.Union([ChatFileError, DirectoryError]),
  }),
  Rpc.make("SaveNote", {
    payload: { origin: NoteOrigin, title: Schema.String, text: Schema.NonEmptyString },
    success: EntryRef,
    error: Schema.Union([ChatNotFound, FileError, DirectoryError]),
  }),
  Rpc.make("ExportMessage", {
    payload: { chatId: ChatId, messageId: Schema.String, projectId: ProjectId, directory: EntryRef },
    success: Schema.NullOr(Schema.String),
    error: Schema.Union([ChatFileError, ImportError]),
  }),
  Rpc.make("GetChatEdits", {
    payload: { chatId: ChatId, messageId: Schema.String, file: EntryRef },
    success: Schema.Array(Hunk),
  }),
  Rpc.make("MarkChatsRead", {
    payload: { chatIds: Schema.Array(ChatId) },
  }),
  Rpc.make("WatchChats", {
    success: Schema.Void,
    stream: true,
  }),
  Rpc.make("WatchChat", {
    payload: { chatId: ChatId, historyRevision: ChatDetail.fields.historyRevision },
    success: ChatEvent,
    error: ChatNotFound,
    stream: true,
  }),
) {}

export class ShellRpcs extends RpcGroup.make(
  Rpc.make("PickDirectory", {
    success: Schema.NullOr(EntryRef),
  }),
  Rpc.make("SuggestFolders", {
    success: Schema.Array(SuggestedFolder),
  }),
  Rpc.make("ShowInFileManager", {
    payload: { entry: EntryRef },
    error: SourceError,
  }),
  Rpc.make("OpenInDefaultApp", {
    payload: { entry: EntryRef },
    error: SourceError,
  }),
  Rpc.make("CopyImage", {
    payload: { entry: EntryRef },
    error: SourceError,
  }),
  Rpc.make("CopyEntries", {
    payload: { entries: Schema.NonEmptyArray(EntryRef) },
    error: SourceError,
  }),
  Rpc.make("ReadClipboardEntries", {
    success: Schema.Array(EntryRef),
  }),
  Rpc.make("WatchUpdater", {
    success: UpdaterState,
    stream: true,
  }),
  Rpc.make("CheckForUpdates"),
  Rpc.make("DownloadUpdate"),
  Rpc.make("RestartToUpdate", {
    payload: { wait: Schema.Boolean },
  }),
  Rpc.make("WatchDeparture", {
    success: DepartureState,
    stream: true,
  }),
  Rpc.make("CancelDeparture"),
  Rpc.make("GetUpdateChanges", {
    payload: { since: Schema.String },
    success: Schema.NullOr(UpdateChanges),
  }),
  Rpc.make("GetAppDataUsage", {
    success: AppDataUsage,
  }),
  Rpc.make("ClearRenditions"),
  Rpc.make("RenderPage", {
    payload: PageRequest,
    success: Schema.Uint8Array,
    error: PageExportFailed,
  }),
  Rpc.make("CopyPage", {
    payload: PageRequest,
    error: PageExportFailed,
  }),
) {}
