import type {
  AgentAccess,
  AgentAction,
  AgentActionKind,
  AgentCommand,
  AgentQuestion,
  Actor,
  AgentProviderId,
  AgentModel,
  AgentProviderStatus,
  AgentUsage,
  QuestionAnswers,
  ChatMessage,
  ChatNaming,
  ChatSummary,
  SettledChatStatus,
  StartedStep,
  StepTitle,
  SubagentId,
  SubagentOutcome,
  Chat,
  ChatId,
  ChatImageType,
  CompactionMeasured,
  CompactionPart,
  ContextSize,
  CreatableKind,
  Dimensions,
  EntryId,
  EntryGroup,
  EntryKind,
  FilterScope,
  FilterSort,
  ModelChoice,
  ModelId,
  EntryRef,
  Hunk,
  CliId,
  CliStatus,
  DatabaseUsage,
  DeviceCode,
  GitStatus,
  GeneratedMediaKind,
  GeneratedMediaType,
  McpServerId,
  McpServerStatus,
  SetupFailed,
  StarchiveStatus,
  SourceError,
  SourceId,
  SourceKey,
  FileToken,
  FileId,
  IgnorePattern,
  PagePosition,
  PagePreview,
  PagePreviewFailed,
  Palette,
  PixelSample,
  Property,
  PropertyKey,
  PropertyValue,
  SampleFailed,
  Rendition,
  ComparedFile,
  FileDiff,
  ReadyComparison,
  RepositoryHead,
  RepositoryId,
  ChangeType,
  Project,
  ProjectIcon,
  ProcessEnded,
  ProcessKind,
  ProcessPage,
  ProjectId,
  Reference,
  SearchQuery,
  UsagePeak,
  ValueQuery,
  MergeFailed,
  MergeRequest,
  PullRequest,
  PullRequestDetails,
  PullRequestDetailsUnavailable,
  PullRequestMerged,
  PullRequestNotice,
  PullRequestsUnavailable,
} from "@starlight/contracts";
import { FileVersion } from "@starlight/contracts";
import {
  Context,
  Data,
  type Duration,
  type Effect,
  type JsonSchema,
  type Option,
  type Redacted,
  type Scope,
  type Stream,
} from "effect";

export interface SourceEntry {
  readonly id: EntryId;
  readonly key: SourceKey;
  readonly name: string;
  readonly kind: EntryKind;
  readonly size: number;
  readonly createdAt: number;
  readonly modifiedAt: number;
  readonly hidden: boolean;
}

export type SourceIdentity = Pick<SourceEntry, "key" | "kind" | "createdAt">;

export const sameIdentity = (a: SourceIdentity | undefined, b: SourceIdentity) =>
  a?.key === b.key && a.kind === b.kind && a.createdAt === b.createdAt;

export const versionOf = ({ modifiedAt, size }: SourceEntry) => FileVersion.make(`${modifiedAt}:${size}`);

export interface IdentifiedEntry extends SourceEntry {
  readonly fileId: FileId;
}

export interface SourceCrumb {
  readonly id: EntryId;
  readonly name: string;
}

export type SourceChange =
  | { readonly _tag: "Changed"; readonly directories: ReadonlyArray<EntryId> }
  | { readonly _tag: "Resync" };

export const resync: SourceChange = { _tag: "Resync" };

export interface ProbedFacts {
  readonly dimensions: Dimensions;
  readonly thumbnail: Dimensions;
  readonly duration: number;
}

export interface ProcessedFacts {
  readonly placeholder: string | null;
  readonly palette: Palette;
  readonly traits: ReadonlyArray<Property>;
}

export type Facts = ProbedFacts & ProcessedFacts;

export type FactName = keyof Facts;

export type FileSnapshot = Pick<SourceEntry, "id" | "key" | "kind" | "size" | "modifiedAt">;

export interface Extractor<A> {
  readonly version: number;
  readonly accepts: (entry: SourceEntry) => boolean;
  readonly extract: (file: FileSnapshot) => Effect.Effect<Option.Option<A>>;
}

export type Extractors = { readonly [F in keyof ProbedFacts]: Extractor<ProbedFacts[F]> };

export interface Processor<A> {
  readonly version: number;
  readonly process: (sample: PixelSample) => A;
}

export interface SourceDriver {
  readonly canonicalize: (id: EntryId) => Effect.Effect<EntryId, SourceError>;
  readonly destinationOf: (id: EntryId) => Effect.Effect<EntryId, SourceError>;
  readonly contains: (root: EntryId, id: EntryId) => boolean;
  readonly prefixBelow: (root: EntryId) => string;
  readonly parent: (id: EntryId) => EntryId;
  readonly resolve: (directory: EntryId, path: string) => EntryId;
  readonly relative: (directory: EntryId, id: EntryId) => string;
  readonly isFullPath: (path: string) => boolean;
  readonly nameOf: (id: EntryId) => string;
  readonly passesThrough: (id: EntryId, names: ReadonlyArray<string>) => boolean;
  readonly trailNames: (root: EntryId, id: EntryId) => ReadonlyArray<string>;
  readonly trail: (root: EntryId, id: EntryId) => ReadonlyArray<SourceCrumb>;
  readonly stat: (id: EntryId) => Effect.Effect<SourceEntry, SourceError>;
  readonly list: (id: EntryId) => Effect.Effect<ReadonlyArray<SourceEntry>, SourceError>;
  readonly listFolders: (
    id: EntryId,
  ) => Effect.Effect<ReadonlyArray<Pick<SourceEntry, "id" | "name">>, SourceError>;
  readonly read: (id: EntryId, limit: number) => Effect.Effect<Uint8Array, SourceError>;
  readonly write: (id: EntryId, content: Uint8Array) => Effect.Effect<SourceEntry, SourceError>;
  readonly create: (
    parent: EntryId,
    name: string,
    kind: CreatableKind,
  ) => Effect.Effect<SourceEntry, SourceError>;
  readonly writeNew: (
    parent: EntryId,
    name: string,
    content: Uint8Array,
  ) => Effect.Effect<SourceEntry, SourceError>;
  readonly stageCopy: (
    from: EntryId,
    parent: EntryId,
    report: (copied: number) => void,
  ) => Effect.Effect<EntryId, SourceError, Scope.Scope>;
  readonly placeNew: (
    staged: EntryId,
    parent: EntryId,
    name: string,
  ) => Effect.Effect<SourceEntry, SourceError>;
  readonly move: (id: EntryId, key: SourceKey, target: EntryId) => Effect.Effect<SourceEntry, SourceError>;
  readonly trash: (id: EntryId, key: SourceKey) => Effect.Effect<void, SourceError>;
  readonly watch: (
    root: EntryId,
    onChange: (change: SourceChange) => void,
  ) => Effect.Effect<void, SourceError, Scope.Scope>;
  readonly checkpoint: (root: EntryId) => Effect.Effect<string, SourceError>;
  readonly changesSince: (root: EntryId, token: string) => Effect.Effect<SourceChange>;
  readonly extractors: Extractors;
  readonly sample: (file: FileSnapshot) => Effect.Effect<Option.Option<PixelSample>, SampleFailed>;
}

export class SourceDrivers extends Context.Service<SourceDrivers, ReadonlyMap<SourceId, SourceDriver>>()(
  "@starlight/core/SourceDrivers",
) {}

export interface LocatedRepository {
  readonly id: RepositoryId;
  readonly root: EntryId;
  readonly gitDir: EntryId;
  readonly commonDir: EntryId;
  readonly metadata: ReadonlyArray<EntryId>;
}

export interface FoundChange {
  readonly path: string;
  readonly type: ChangeType;
  readonly entry: Pick<SourceEntry, "id" | "kind"> | null;
}

export interface FoundChanges {
  readonly total: number;
  readonly changes: ReadonlyArray<FoundChange>;
}

export interface FoundComparison extends Omit<ReadyComparison, "_tag" | "files"> {
  readonly files: ReadonlyArray<Omit<ComparedFile, "ref">>;
}

export interface Commit {
  readonly id: string;
  readonly author: string;
  readonly date: string;
  readonly subject: string;
}

export class RepositoryFailed extends Data.TaggedError("RepositoryFailed")<{ readonly message: string }> {}

export class SettingsBlocked extends Data.TaggedError("SettingsBlocked") {
  override get message() {
    return "Starlight can’t do this because Git might run programs with this repository’s settings.";
  }
}

export type GitError = RepositoryFailed | SettingsBlocked;

export interface WorktreeBases {
  readonly bases: ReadonlyArray<string>;
  readonly recommended: string;
}

export interface WorktreeBranch {
  readonly branch: string;
  readonly start: string;
}

export interface Worktree extends WorktreeBranch {
  readonly base: string | null;
  readonly repository: EntryRef;
  readonly folder: EntryRef;
}

export interface ProjectCopy extends Worktree {
  readonly projectId: ProjectId;
}

export interface CopyPullRequest extends Pick<PullRequest, "number" | "branch" | "state" | "target"> {
  readonly mergeBase: string | null;
  readonly commits: ReadonlyArray<string>;
}

export class CopyPullRequestStore extends Context.Service<
  CopyPullRequestStore,
  {
    readonly list: (copy: ProjectId) => Effect.Effect<ReadonlyArray<CopyPullRequest>>;
    readonly save: (copy: ProjectId, pullRequests: ReadonlyArray<CopyPullRequest>) => Effect.Effect<boolean>;
    readonly saveUserMerge: (copy: ProjectId, number: number) => Effect.Effect<void>;
    readonly unreportedMerges: (copy: ProjectId) => Effect.Effect<ReadonlyArray<PullRequestMerged>>;
    readonly markMergeReported: (copy: ProjectId, number: number) => Effect.Effect<void>;
  }
>()("@starlight/core/CopyPullRequestStore") {}

export interface CopyHistory extends Pick<Worktree, "base" | "start"> {
  readonly pullRequests: ReadonlyArray<CopyPullRequest>;
}

export interface FoundPullRequest extends Omit<PullRequest, "notice">, CopyPullRequest {
  readonly notices: Readonly<Record<PullRequestNotice, boolean>>;
}

export class PullRequestHost extends Context.Service<
  PullRequestHost,
  {
    readonly find: (
      remoteUrl: string,
      branches: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<FoundPullRequest>, PullRequestsUnavailable>;
    readonly details: (
      remoteUrl: string,
      number: number,
    ) => Effect.Effect<PullRequestDetails, PullRequestDetailsUnavailable>;
    readonly merge: (
      remoteUrl: string,
      request: Pick<MergeRequest, "number" | "head" | "method">,
    ) => Effect.Effect<void, MergeFailed>;
  }
>()("@starlight/core/PullRequestHost") {}

export interface RepositoryDriver {
  readonly find: (
    directory: EntryId,
    accepts: (root: EntryId) => boolean,
  ) => Effect.Effect<Option.Option<LocatedRepository>>;
  readonly head: (repository: LocatedRepository) => Effect.Effect<RepositoryHead | null>;
  readonly recentBranches: (repository: LocatedRepository) => Effect.Effect<ReadonlyArray<string>>;
  readonly remoteUrl: (repository: LocatedRepository) => Effect.Effect<string, GitError>;
  readonly branchTips: (
    repository: LocatedRepository,
    branches: ReadonlyArray<string>,
  ) => Effect.Effect<ReadonlyMap<string, string>, GitError>;
  readonly changes: (
    repository: LocatedRepository,
    scope: EntryId,
    limit: number,
  ) => Effect.Effect<FoundChanges, GitError>;
  readonly diff: (
    repository: LocatedRepository,
    path: EntryId,
    commit: string | null,
  ) => Effect.Effect<string, GitError>;
  readonly compare: (
    repository: LocatedRepository,
    scope: EntryId,
    history: CopyHistory | null,
    limit: number,
  ) => Effect.Effect<FoundComparison, GitError>;
  readonly compareFile: (
    repository: LocatedRepository,
    file: EntryId,
    from: string,
  ) => Effect.Effect<FileDiff, GitError>;
  readonly log: (
    repository: LocatedRepository,
    path: EntryId,
    limit: number,
  ) => Effect.Effect<ReadonlyArray<Commit>, GitError>;
  readonly bases: (repository: LocatedRepository) => Effect.Effect<Option.Option<WorktreeBases>, GitError>;
  readonly updateBase: (repository: LocatedRepository, base: string) => Effect.Effect<void, GitError>;
  readonly addWorktree: (
    repository: LocatedRepository,
    worktree: { readonly id: string; readonly branch: string; readonly base: string },
  ) => Effect.Effect<{ readonly folder: EntryId; readonly start: string }, GitError>;
  readonly renameUnpublishedBranch: (
    worktree: LocatedRepository,
    branch: string,
    names: ReadonlyArray<string>,
  ) => Effect.Effect<Option.Option<string>, GitError>;
  readonly hasUnsavedWork: (worktree: LocatedRepository) => Effect.Effect<boolean, GitError>;
  readonly removeWorktree: (
    repository: LocatedRepository,
    worktree: WorktreeBranch & { readonly folder: EntryId },
    discard: boolean,
  ) => Effect.Effect<void, GitError>;
  readonly worktreeFolders: Effect.Effect<ReadonlyArray<Pick<SourceEntry, "id" | "name">>>;
  readonly measureWorktree: (folder: EntryId) => Effect.Effect<number, Error>;
}

export class RepositoryDrivers extends Context.Service<
  RepositoryDrivers,
  ReadonlyMap<SourceId, RepositoryDriver>
>()("@starlight/core/RepositoryDrivers") {}

export class FileTokens extends Context.Service<
  FileTokens,
  { readonly issue: (ref: EntryRef, entry: IdentifiedEntry) => FileToken }
>()("@starlight/core/FileTokens") {}

export interface StoredFact {
  readonly fileId: FileId;
  readonly size: number;
  readonly modifiedAt: number;
  readonly version: number;
  readonly value: string | null;
}

export interface NewFact extends StoredFact {
  readonly properties: ReadonlyArray<Property>;
}

export interface FactScope {
  readonly source: SourceId;
  readonly fact: FactName;
}

export class FactStore extends Context.Service<
  FactStore,
  {
    readonly inDirectory: (scope: FactScope, directory: EntryId) => Effect.Effect<ReadonlyArray<StoredFact>>;
    readonly ofFiles: (
      fact: FactName,
      fileIds: ReadonlyArray<FileId>,
    ) => Effect.Effect<ReadonlyArray<StoredFact>>;
    readonly save: (fact: FactName, facts: ReadonlyArray<NewFact>) => Effect.Effect<void>;
    readonly remove: (fileIds: ReadonlyArray<FileId>) => Effect.Effect<void>;
  }
>()("@starlight/core/FactStore") {}

export interface StoredEntry extends SourceEntry {
  readonly fileId: FileId | null;
  readonly ignored: boolean;
}

export interface EntryToStore extends StoredEntry {
  readonly movedFrom?: EntryId | undefined;
}

export interface UncatalogedEntry extends StoredEntry {
  readonly parent: EntryId;
  readonly cataloged: number;
}

export interface FoundEntry extends StoredEntry {
  readonly source: SourceId;
}

export interface EntryQuery extends SearchQuery {
  readonly within: ReadonlyArray<EntryRef> | null;
}

export interface EntryFilter extends FilterScope {
  readonly within: ReadonlyArray<EntryRef>;
}

export interface EntryValueQuery extends EntryFilter, ValueQuery {}

export interface EntryPageQuery extends EntryFilter {
  readonly group: EntryGroup;
  readonly sort: FilterSort | null;
  readonly after: PagePosition | null;
  readonly limit: number;
}

export interface EntryPage {
  readonly entries: ReadonlyArray<FoundEntry>;
  readonly next: PagePosition | null;
}

export class EntryStore extends Context.Service<
  EntryStore,
  {
    readonly roots: Effect.Effect<ReadonlyArray<EntryRef>>;
    readonly find: (source: SourceId, id: EntryId) => Effect.Effect<Option.Option<StoredEntry>>;
    readonly findMoved: (source: SourceId, from: EntryId) => Effect.Effect<Option.Option<StoredEntry>>;
    readonly children: (source: SourceId, directory: EntryId) => Effect.Effect<ReadonlyArray<StoredEntry>>;
    readonly withKeys: (
      source: SourceId,
      keys: ReadonlyArray<SourceKey>,
    ) => Effect.Effect<ReadonlyArray<StoredEntry>>;
    readonly visibleWithKey: (source: SourceId, key: SourceKey) => Effect.Effect<ReadonlyArray<StoredEntry>>;
    readonly save: (
      source: SourceId,
      directory: EntryId,
      entries: ReadonlyArray<EntryToStore>,
    ) => Effect.Effect<void>;
    readonly remove: (
      source: SourceId,
      ids: ReadonlyArray<EntryId>,
      keep: ReadonlyArray<EntryId>,
    ) => Effect.Effect<ReadonlyArray<FileId>>;
    readonly search: (query: EntryQuery) => Effect.Effect<ReadonlyArray<FoundEntry>>;
    readonly list: (query: EntryPageQuery) => Effect.Effect<EntryPage>;
    readonly presentProperties: (filter: EntryFilter) => Effect.Effect<ReadonlyArray<PropertyKey>>;
    readonly propertyValues: (query: EntryValueQuery) => Effect.Effect<ReadonlyArray<PropertyValue>>;
    readonly uncataloged: (
      source: SourceId,
      version: number,
      after: UncatalogedEntry | null,
      limit: number,
    ) => Effect.Effect<ReadonlyArray<UncatalogedEntry>>;
    readonly markCataloged: (
      source: SourceId,
      entries: ReadonlyArray<StoredEntry>,
      version: number,
    ) => Effect.Effect<void>;
  }
>()("@starlight/core/EntryStore") {}

export interface SettingStore<A> {
  readonly load: Effect.Effect<Option.Option<A>>;
  readonly save: (value: A) => Effect.Effect<void>;
}

export class IgnoreStore extends Context.Service<IgnoreStore, SettingStore<ReadonlyArray<IgnorePattern>>>()(
  "@starlight/core/IgnoreStore",
) {}

export interface Checkpoint {
  readonly token: string;
  readonly patterns: ReadonlyArray<IgnorePattern>;
}

export class CheckpointStore extends Context.Service<
  CheckpointStore,
  {
    readonly roots: Effect.Effect<ReadonlyArray<EntryRef>>;
    readonly get: (root: EntryRef) => Effect.Effect<Option.Option<Checkpoint>>;
    readonly save: (root: EntryRef, checkpoint: Checkpoint) => Effect.Effect<void>;
    readonly remove: (root: EntryRef) => Effect.Effect<void>;
  }
>()("@starlight/core/CheckpointStore") {}

export class ProjectStore extends Context.Service<
  ProjectStore,
  {
    readonly create: (project: Omit<Project, "createdAt">) => Effect.Effect<Project>;
    readonly createCopy: (project: Project, worktree: Worktree, chatId: ChatId) => Effect.Effect<ProjectId>;
    readonly findCopy: (id: ProjectId) => Effect.Effect<Option.Option<ProjectCopy>>;
    readonly setBranch: (copy: ProjectId, branch: string) => Effect.Effect<void>;
    readonly rename: (id: ProjectId, name: string) => Effect.Effect<void>;
    readonly setIcon: (id: ProjectId, icon: ProjectIcon) => Effect.Effect<void>;
    readonly remove: (id: ProjectId) => Effect.Effect<void>;
    readonly changeFolder: (
      id: ProjectId,
      folder: EntryRef,
      moves: ReadonlyArray<ProjectEntryMove>,
    ) => Effect.Effect<void>;
    readonly findById: (id: ProjectId) => Effect.Effect<Option.Option<Project>>;
    readonly list: Effect.Effect<ReadonlyArray<Project>>;
    readonly copies: Effect.Effect<ReadonlyArray<Project>>;
  }
>()("@starlight/core/ProjectStore") {}

export type StoredFavorite =
  | ({ readonly _tag: "Entry"; readonly ref: EntryRef } & SourceIdentity)
  | { readonly _tag: "Chat"; readonly id: ChatId };

export interface ProjectEntry {
  readonly projectId: ProjectId;
  readonly ref: EntryRef;
}

export interface ProjectEntryMove extends ProjectEntry {
  readonly to: EntryRef;
}

export class FavoriteStore extends Context.Service<
  FavoriteStore,
  {
    readonly list: (projectId: ProjectId) => Effect.Effect<ReadonlyArray<StoredFavorite>>;
    readonly entries: Effect.Effect<ReadonlyArray<ProjectEntry & SourceIdentity>>;
    readonly add: (projectId: ProjectId, favorite: StoredFavorite) => Effect.Effect<void>;
    readonly remove: (projectId: ProjectId, target: Reference) => Effect.Effect<void>;
    readonly identify: (ref: EntryRef, identity: SourceIdentity) => Effect.Effect<void>;
    readonly relocate: (relocations: ReadonlyArray<ProjectEntryMove>) => Effect.Effect<void>;
    readonly forget: (entries: ReadonlyArray<ProjectEntry>) => Effect.Effect<void>;
  }
>()("@starlight/core/FavoriteStore") {}

export class NotesFolderStore extends Context.Service<
  NotesFolderStore,
  {
    readonly find: (projectId: ProjectId) => Effect.Effect<Option.Option<EntryRef>>;
    readonly list: Effect.Effect<ReadonlyArray<ProjectEntry>>;
    readonly save: (projectId: ProjectId, folder: EntryRef) => Effect.Effect<void>;
    readonly remove: (projectId: ProjectId) => Effect.Effect<void>;
  }
>()("@starlight/core/NotesFolderStore") {}

export interface AuditRecord {
  readonly actor: Actor;
  readonly action: string;
  readonly target: string;
}

export class AuditLog extends Context.Service<
  AuditLog,
  { readonly record: (entry: AuditRecord) => Effect.Effect<void> }
>()("@starlight/core/AuditLog") {}

export interface UsageSample {
  readonly at: number;
  readonly provider: AgentProviderId;
  readonly label: string;
  readonly usedPercent: number;
  readonly resetsAt: number;
  readonly durationMs: number;
}

export interface UsageWindowFilter {
  readonly now: number;
  readonly minDurationMs: number;
}

export class UsageStore extends Context.Service<
  UsageStore,
  {
    readonly record: (samples: ReadonlyArray<UsageSample>) => Effect.Effect<void>;
    readonly forget: (before: number) => Effect.Effect<void>;
    readonly open: (filter: UsageWindowFilter) => Effect.Effect<ReadonlyArray<UsageSample>>;
    readonly peaks: (filter: UsageWindowFilter) => Effect.Effect<ReadonlyArray<UsagePeak>>;
  }
>()("@starlight/core/UsageStore") {}

export class DatabaseMeter extends Context.Service<
  DatabaseMeter,
  { readonly measure: Effect.Effect<DatabaseUsage> }
>()("@starlight/core/DatabaseMeter") {}

export class Renditions extends Context.Service<
  Renditions,
  { readonly read: (token: FileToken, size: number) => Effect.Effect<Option.Option<Rendition>> }
>()("@starlight/core/Renditions") {}

export class PagePreviews extends Context.Service<
  PagePreviews,
  {
    readonly render: (token: FileToken, width: number) => Effect.Effect<PagePreview, PagePreviewFailed>;
  }
>()("@starlight/core/PagePreviews") {}

export class AppBadge extends Context.Service<
  AppBadge,
  { readonly show: (count: number) => Effect.Effect<void> }
>()("@starlight/core/AppBadge") {}

export class PdfUnreadable extends Data.TaggedError("PdfUnreadable") {
  override get message() {
    return "Starlight can't read this PDF.";
  }
}

export class PdfText extends Context.Service<
  PdfText,
  { readonly pages: (content: Uint8Array) => Effect.Effect<ReadonlyArray<string>, PdfUnreadable> }
>()("@starlight/core/PdfText") {}

export class CurrentActor extends Context.Service<CurrentActor, Actor>()("@starlight/core/CurrentActor") {}

export interface AgentImage {
  readonly _tag: "Image";
  readonly mediaType: ChatImageType;
  readonly data: string;
}

export type AgentContent = { readonly _tag: "Text"; readonly text: string } | AgentImage;

export interface AgentToolResult {
  readonly content: ReadonlyArray<AgentContent>;
  readonly failed: boolean;
}

export interface AgentTool {
  readonly name: string;
  readonly description: string;
  readonly parameters: JsonSchema.JsonSchema;
  readonly onDemand: boolean;
}

export type AgentStep =
  | { readonly _tag: "Tool"; readonly title: StepTitle; readonly action: AgentActionKind }
  | { readonly _tag: "Page"; readonly title: string };

export type QuestionsReply =
  | { readonly _tag: "Answered"; readonly answers: QuestionAnswers }
  | { readonly _tag: "Declined"; readonly reason: string };

export interface AgentToolkit {
  readonly tools: ReadonlyArray<AgentTool>;
  readonly call: (name: string, input: unknown, step: StartedStep | null) => Effect.Effect<AgentToolResult>;
  readonly step: (name: string, input: unknown) => Effect.Effect<AgentStep | null>;
  readonly ask: (questions: ReadonlyArray<AgentQuestion>, step: StartedStep) => Effect.Effect<QuestionsReply>;
}

export interface AgentWorkspace {
  readonly directory: string;
  readonly gitDirectories: ReadonlyArray<string>;
  readonly separate: boolean;
  readonly unrestricted: boolean;
  readonly approve: (action: AgentAction, step: StartedStep) => Effect.Effect<boolean>;
  readonly approveSandboxed: (command: AgentCommand, step: StartedStep) => Effect.Effect<boolean>;
}

export interface AgentMessage {
  readonly id: string;
  readonly content: ReadonlyArray<AgentContent>;
}

export interface AgentSessionInput {
  readonly session: Option.Option<string>;
  readonly context: ContextSize | null;
  readonly model: ModelChoice;
  readonly toolkit: AgentToolkit;
  readonly workspace: Option.Option<AgentWorkspace>;
  readonly wantsSuggestion: boolean;
}

export interface AgentTurnInput extends AgentSessionInput {
  readonly turnId: string;
  readonly prompt: ReadonlyArray<AgentContent>;
  readonly nextSteer: Effect.Effect<AgentMessage>;
}

export interface FileEdit {
  readonly ref: EntryRef;
  readonly hunks: ReadonlyArray<Hunk>;
}

export type WebLookup =
  | { readonly _tag: "Search"; readonly queries: ReadonlyArray<string> }
  | { readonly _tag: "Page"; readonly url: string };

export type AgentTurnEvent =
  | { readonly _tag: "TextStarted" }
  | { readonly _tag: "TextAppended"; readonly text: string }
  | { readonly _tag: "ThinkingStarted" }
  | { readonly _tag: "ThinkingAppended"; readonly text: string }
  | { readonly _tag: "ThinkingFinished" }
  | (StartedStep & { readonly _tag: "ToolStarted"; readonly name: string; readonly input: unknown })
  | (StartedStep & { readonly _tag: "ActionStarted"; readonly action: AgentAction })
  | { readonly _tag: "ToolRunning"; readonly id: string }
  | {
      readonly _tag: "ToolFinished";
      readonly id: string;
      readonly failed: boolean;
      readonly error: string | null;
      readonly edits: ReadonlyArray<FileEdit>;
    }
  | { readonly _tag: "MessageReceived"; readonly id: string }
  | (StartedStep & { readonly _tag: "WebLookupStarted"; readonly lookup: WebLookup })
  | { readonly _tag: "WebLookupFinished"; readonly id: string; readonly lookup: WebLookup }
  | (StartedStep & {
      readonly _tag: "SubagentStarted";
      readonly id: SubagentId;
      readonly title: string;
    })
  | { readonly _tag: "SubagentBackgrounded"; readonly id: SubagentId }
  | {
      readonly _tag: "SubagentFinished";
      readonly id: SubagentId;
      readonly status: SubagentOutcome;
      readonly report?: string;
    }
  | { readonly _tag: "ImageStarted"; readonly id: string }
  | { readonly _tag: "ImageGenerated"; readonly id: string; readonly content: Uint8Array }
  | { readonly _tag: "ImageFailed"; readonly id: string; readonly message: string }
  | CompactionPart
  | CompactionMeasured
  | (Omit<ContextSize, "measuredAt"> & { readonly _tag: "ContextMeasured" })
  | { readonly _tag: "SessionOpened"; readonly session: string };

export class AgentTurnFailed extends Data.TaggedError("AgentTurnFailed")<{
  readonly message: string;
  readonly contextFull?: boolean;
}> {
  static from = (cause: unknown) =>
    cause instanceof AgentTurnFailed
      ? cause
      : new AgentTurnFailed({ message: cause instanceof Error ? cause.message : String(cause) });
}

export interface AgentTurnIds {
  readonly kept: ReadonlyArray<string>;
  readonly removed: ReadonlyArray<string>;
}

export interface CutSession {
  readonly session: Option.Option<string>;
  readonly renamedTurns: ReadonlyMap<string, string>;
}

export class AgentCutFailed extends Data.TaggedError("AgentCutFailed")<{
  readonly message: string;
  readonly outcome: "Intact" | "NotReached" | "Unknown";
}> {}

export interface AgentGeneration {
  readonly model: ModelId;
  readonly effort: string | null;
  readonly instructions: string;
  readonly prompt: string;
  readonly schema: JsonSchema.JsonSchema;
}

export interface AgentProviderDriver {
  readonly name: string;
  readonly status: Effect.Effect<AgentProviderStatus>;
  readonly models: Effect.Effect<ReadonlyArray<AgentModel>>;
  readonly usage: Effect.Effect<AgentUsage>;
  readonly usageIfRunning: Effect.Effect<Option.Option<AgentUsage>>;
  readonly prepare: Effect.Effect<void>;
  readonly install: Effect.Effect<void, Error>;
  readonly signIn: Effect.Effect<void, Error>;
  readonly hasUpdate: Effect.Effect<boolean>;
  readonly update: Effect.Effect<void, Error>;
  readonly cancelSetup: Effect.Effect<void>;
  readonly release: (session: string) => Effect.Effect<void, Error>;
  readonly forget: (session: string) => Effect.Effect<void, Error>;
  readonly cut: (session: string, turns: AgentTurnIds) => Effect.Effect<CutSession, AgentCutFailed>;
  readonly canLimitReplies: boolean;
  readonly generate: (generation: AgentGeneration) => Effect.Effect<unknown, Error>;
  readonly respond: (input: AgentTurnInput) => Stream.Stream<AgentTurnEvent, AgentTurnFailed>;
  readonly compact?: (input: AgentSessionInput) => Stream.Stream<AgentTurnEvent, AgentTurnFailed>;
  readonly suggest?: (session: string) => Effect.Effect<Option.Option<string>, Error>;
}

export class AgentProviderDrivers extends Context.Service<
  AgentProviderDrivers,
  ReadonlyMap<AgentProviderId, AgentProviderDriver>
>()("@starlight/core/AgentProviderDrivers") {}

export class AgentAccessStore extends Context.Service<AgentAccessStore, SettingStore<AgentAccess>>()(
  "@starlight/core/AgentAccessStore",
) {}

export class ChatNamingStore extends Context.Service<ChatNamingStore, SettingStore<ChatNaming>>()(
  "@starlight/core/ChatNamingStore",
) {}

export class MessageSuggestionsStore extends Context.Service<
  MessageSuggestionsStore,
  SettingStore<boolean>
>()("@starlight/core/MessageSuggestionsStore") {}

export type ReadyChat = Chat & { readonly workingProjectId: ProjectId };

export interface StoredChat {
  readonly historyRevision: number;
  readonly chat: Chat;
  readonly pendingBase: string | null;
  readonly pendingRewind: PendingRewind | null;
  readonly session: Option.Option<string>;
  readonly context: ContextSize | null;
}

export interface StoredTurn {
  readonly id: string;
  readonly messageId: string | null;
}

export interface Rewind extends CutSession, PendingRewind {
  readonly removedIds: ReadonlyArray<string>;
  readonly since: number;
  readonly keptUpdates: ChatMessage | null;
}

export interface UnfinishedReply {
  readonly chatId: ChatId;
  readonly reply: ChatMessage;
}

export type NewMessage = Pick<ChatMessage, "id" | "parts">;

export interface StoredQueuedMessage extends NewMessage {
  readonly model: ModelChoice;
  readonly actor: Actor;
}

export interface PendingRewind {
  readonly messageId: string;
  readonly replacement: StoredQueuedMessage | null;
}

export interface ChatProgress {
  readonly status: SettledChatStatus | null;
  readonly unread: boolean;
}

export const caughtUp: ChatProgress = { status: "idle", unread: false };

export class ChatStore extends Context.Service<
  ChatStore,
  {
    readonly list: Effect.Effect<ReadonlyArray<ChatSummary>>;
    readonly search: (
      query: string,
      limit: number,
      projectId: ProjectId | null,
    ) => Effect.Effect<ReadonlyArray<Pick<Chat, "id" | "title">>>;
    readonly find: (id: ChatId) => Effect.Effect<Option.Option<StoredChat>>;
    readonly messages: (id: ChatId) => Effect.Effect<ReadonlyArray<ChatMessage>>;
    readonly create: (input: {
      readonly projectId: ProjectId;
      readonly base: string | null;
      readonly model: ModelChoice;
      readonly title: string;
    }) => Effect.Effect<StoredChat>;
    readonly append: (id: ChatId, message: ChatMessage, progress: ChatProgress | null) => Effect.Effect<void>;
    readonly removeMessage: (id: ChatId, messageId: string) => Effect.Effect<void>;
    readonly startTurn: (id: ChatId, turnId: string, prompt: ChatMessage | null) => Effect.Effect<void>;
    readonly turns: (id: ChatId) => Effect.Effect<ReadonlyArray<StoredTurn>>;
    readonly setPendingRewind: (id: ChatId, rewind: PendingRewind | null) => Effect.Effect<void>;
    readonly pendingRewinds: Effect.Effect<ReadonlyArray<ChatId>>;
    readonly rewind: (id: ChatId, rewind: Rewind) => Effect.Effect<void>;
    readonly queue: (id: ChatId) => Effect.Effect<ReadonlyArray<StoredQueuedMessage>>;
    readonly addQueued: (id: ChatId, message: StoredQueuedMessage) => Effect.Effect<void>;
    readonly removeQueued: (id: ChatId, messageId: string) => Effect.Effect<boolean>;
    readonly markRead: (ids: ReadonlyArray<ChatId>) => Effect.Effect<void>;
    readonly saveUnfinished: (id: ChatId, reply: ChatMessage) => Effect.Effect<void>;
    readonly unfinished: Effect.Effect<ReadonlyArray<UnfinishedReply>>;
    readonly addEdits: (id: ChatId, messageId: string, edits: ReadonlyArray<FileEdit>) => Effect.Effect<void>;
    readonly edits: (id: ChatId, messageId: string, file: EntryRef) => Effect.Effect<ReadonlyArray<Hunk>>;
    readonly saveSession: (id: ChatId, session: string) => Effect.Effect<void>;
    readonly saveContext: (id: ChatId, context: ContextSize | null) => Effect.Effect<void>;
    readonly saveModel: (id: ChatId, model: ModelChoice) => Effect.Effect<void>;
    readonly rename: (id: ChatId, title: string) => Effect.Effect<void>;
    readonly replaceTitle: (id: ChatId, previous: string, title: string) => Effect.Effect<boolean>;
    readonly remove: (id: ChatId) => Effect.Effect<void>;
  }
>()("@starlight/core/ChatStore") {}

export interface LinkMove {
  readonly from: EntryRef;
  readonly to: EntryRef;
}

export interface SavedLinkMove extends LinkMove {
  readonly actor: Actor;
  readonly attempts: number;
}

export interface LinkWrite {
  readonly source: SourceId;
  readonly key: SourceKey;
  readonly version: FileVersion;
}

export class LinkUpdateStore extends Context.Service<
  LinkUpdateStore,
  {
    readonly addMove: (move: LinkMove, actor: Actor) => Effect.Effect<void>;
    readonly start: Effect.Effect<{
      readonly moves: ReadonlyArray<SavedLinkMove>;
      readonly writes: ReadonlyArray<LinkWrite>;
    }>;
    readonly startWrite: (write: LinkWrite) => Effect.Effect<void>;
    readonly finish: Effect.Effect<void>;
  }
>()("@starlight/core/LinkUpdateStore") {}

export interface Cleanup {
  readonly kind: string;
  readonly target: string;
}

export class CleanupStore extends Context.Service<
  CleanupStore,
  {
    readonly list: Effect.Effect<ReadonlyArray<Cleanup>>;
    readonly remove: (cleanup: Cleanup) => Effect.Effect<void>;
  }
>()("@starlight/core/CleanupStore") {}

export type ChatFileType = GeneratedMediaType | "text/html";

export class ChatFileFailed extends Data.TaggedError("ChatFileFailed")<{ readonly cause: unknown }> {
  override get message() {
    return "Starlight couldn't save this file.";
  }
}

export class ChatFileStore extends Context.Service<
  ChatFileStore,
  {
    readonly locate: (chatId: ChatId, file: FileId) => Effect.Effect<EntryRef>;
    readonly add: (
      chatId: ChatId,
      file: FileId,
      type: ChatFileType,
      content: Uint8Array,
    ) => Effect.Effect<void, ChatFileFailed>;
    readonly remove: (file: EntryRef) => Effect.Effect<void, ChatFileFailed>;
    readonly removeAll: (chatId: ChatId) => Effect.Effect<void, ChatFileFailed>;
  }
>()("@starlight/core/ChatFileStore") {}

export interface CommandLimits {
  readonly directory: string;
  readonly timeout: Duration.Input;
}

export interface ShellCommand extends CommandLimits {
  readonly command: string;
  readonly env: Readonly<Record<string, Redacted.Redacted>>;
}

export class CommandShell extends Context.Service<
  CommandShell,
  { readonly name: string; readonly readVariable: (name: string) => string }
>()("@starlight/core/CommandShell") {}

export interface CommandOutput {
  readonly text: string;
  readonly startCut: boolean;
  readonly endCut: boolean;
}

export interface CommandResult {
  readonly failure: string | null;
  readonly stdout: CommandOutput;
  readonly stderr: CommandOutput;
}

export class CommandRunner extends Context.Service<
  CommandRunner,
  { readonly run: (command: ShellCommand) => Effect.Effect<CommandResult, Error> }
>()("@starlight/core/CommandRunner") {}

export type ProcessCommand = Omit<ShellCommand, "timeout">;

export type ProcessEnd =
  | { readonly _tag: "Exited"; readonly failure: string | null }
  | { readonly _tag: "StopFailed"; readonly message: string };

export interface RunningProcess {
  readonly pid: number;
  readonly output: () => CommandOutput;
  readonly ended: Effect.Effect<ProcessEnd>;
  readonly stop: () => void;
}

export class ProcessRunner extends Context.Service<
  ProcessRunner,
  { readonly start: (command: ProcessCommand) => Effect.Effect<RunningProcess, Error> }
>()("@starlight/core/ProcessRunner") {}

export interface StoredProcess {
  readonly id: string;
  readonly chatId: ChatId;
  readonly kind: ProcessKind;
  readonly name: string;
  readonly startedAt: number;
}

export interface StoredGeneration {
  readonly id: string;
  readonly chatId: ChatId;
  readonly server: McpServerId;
  readonly kind: GeneratedMediaKind;
  readonly task: string;
  readonly startedAt: number;
}

export class GenerationStore extends Context.Service<
  GenerationStore,
  {
    readonly add: (generation: StoredGeneration) => Effect.Effect<void>;
    readonly remove: (id: string) => Effect.Effect<void>;
    readonly all: Effect.Effect<ReadonlyArray<StoredGeneration>>;
  }
>()("@starlight/core/GenerationStore") {}

export class ProcessStore extends Context.Service<
  ProcessStore,
  {
    readonly add: (process: StoredProcess) => Effect.Effect<void>;
    readonly remove: (id: string) => Effect.Effect<void>;
    readonly takeAll: Effect.Effect<ReadonlyArray<StoredProcess>>;
  }
>()("@starlight/core/ProcessStore") {}

export interface HeldReply {
  readonly chatId: ChatId;
  readonly causes: ReadonlyArray<ProcessEnded>;
}

export interface HeldWork {
  readonly savedAt: number;
  readonly queues: ReadonlyArray<ChatId>;
  readonly replies: ReadonlyArray<HeldReply>;
}

export class HeldWorkStore extends Context.Service<HeldWorkStore, SettingStore<HeldWork | null>>()(
  "@starlight/core/HeldWorkStore",
) {}

export class LocalServers extends Context.Service<
  LocalServers,
  {
    readonly ports: (
      pids: ReadonlyArray<number>,
    ) => Effect.Effect<ReadonlyMap<number, ReadonlyArray<number>>, Error>;
    readonly request: (pid: number, page: ProcessPage) => Effect.Effect<CommandResult, Error>;
  }
>()("@starlight/core/LocalServers") {}

export class Git extends Context.Service<
  Git,
  {
    readonly status: Effect.Effect<GitStatus>;
    readonly install: Effect.Effect<void, SetupFailed>;
  }
>()("@starlight/core/Git") {}

export interface Cli {
  readonly status: Effect.Effect<CliStatus>;
  readonly install: Effect.Effect<void, SetupFailed>;
  readonly signIn: Stream.Stream<DeviceCode, SetupFailed>;
  readonly cancelSetup: Effect.Effect<void>;
}

export interface CloudflareCommand extends CommandLimits {
  readonly args: ReadonlyArray<string>;
  readonly env: Readonly<Record<string, string>>;
}

export class CloudflareCli extends Context.Service<
  CloudflareCli,
  {
    readonly connect: Effect.Effect<
      (command: CloudflareCommand) => Effect.Effect<CommandResult, Error>,
      CliStatus
    >;
    readonly signOut: Effect.Effect<void, SetupFailed>;
  }
>()("@starlight/core/CloudflareCli") {}

export class Clis extends Context.Service<Clis, Readonly<Record<CliId, Cli>>>()("@starlight/core/Clis") {}

export class Starchive extends Context.Service<
  Starchive,
  {
    readonly status: Effect.Effect<StarchiveStatus>;
    readonly signIn: Effect.Effect<void, SetupFailed>;
    readonly cancelSignIn: Effect.Effect<void>;
    readonly signOut: Effect.Effect<void, SetupFailed>;
  }
>()("@starlight/core/Starchive") {}

export type McpContent =
  | { readonly _tag: "Text"; readonly text: string }
  | { readonly _tag: "Media"; readonly mediaType: string; readonly data: string }
  | {
      readonly _tag: "Link";
      readonly url: string;
      readonly name: string;
      readonly mediaType: Option.Option<string>;
    };

export interface McpJob {
  readonly task: string;
  readonly kind: GeneratedMediaKind;
}

export interface McpToolResult {
  readonly content: ReadonlyArray<McpContent>;
  readonly failed: boolean;
  readonly jobs: ReadonlyArray<McpJob>;
}

export interface McpMedia {
  readonly type: GeneratedMediaType;
  readonly content: Uint8Array;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly parameters: JsonSchema.JsonSchema;
  readonly readOnly: boolean;
}

export interface McpConnection {
  readonly tools: Effect.Effect<ReadonlyArray<McpTool>, McpServerStatus>;
  readonly call: (
    name: string,
    input: Readonly<Record<string, unknown>>,
  ) => Effect.Effect<McpToolResult, McpServerStatus | Error>;
}

export class McpServers extends Context.Service<
  McpServers,
  {
    readonly status: (id: McpServerId) => Effect.Effect<McpServerStatus>;
    readonly signIn: (id: McpServerId) => Effect.Effect<void, SetupFailed>;
    readonly cancelSignIn: (id: McpServerId) => Effect.Effect<void>;
    readonly signOut: (id: McpServerId) => Effect.Effect<void, SetupFailed>;
    readonly connect: (id: McpServerId) => Effect.Effect<McpConnection, McpServerStatus>;
    readonly follow: (id: McpServerId, job: McpJob) => Effect.Effect<McpMedia, McpServerStatus | Error>;
  }
>()("@starlight/core/McpServers") {}

export class IdGenerator extends Context.Service<IdGenerator, { readonly next: Effect.Effect<string> }>()(
  "@starlight/core/IdGenerator",
) {}
