import { Layer } from "effect";
import { Approvals } from "./agent-access/approvals.ts";
import { AgentWorkspaces } from "./agent-access/workspaces.ts";
import { AgentTools } from "./agent-tools/agent-tools.ts";
import { AgentProviders } from "./agents.ts";
import { AppBadgeUpdaterLive } from "./app-badge-updater.ts";
import { EntryIndex } from "./entry-index.ts";
import { IgnoreRules } from "./ignore-rules.ts";
import { Catalog } from "./catalog.ts";
import { CatalogerLive } from "./cataloger.ts";
import { ChatCleanupsLive } from "./chat-cleanups.ts";
import { ChatFiles } from "./chat-files.ts";
import { ChatImages } from "./chat-images.ts";
import { ChatPages } from "./chat-pages.ts";
import { ChatTitles } from "./chat-titles.ts";
import { Chats } from "./chats.ts";
import { Cleanups } from "./cleanups.ts";
import { Comparisons } from "./comparisons.ts";
import { CopyHeads } from "./copy-heads.ts";
import { CopyPullRequests } from "./copy-pull-requests.ts";
import { Entries } from "./entries.ts";
import { FavoriteFollowerLive, Favorites } from "./favorites.ts";
import { Files } from "./files.ts";
import { IndexerLive } from "./indexer.ts";
import { Links } from "./links.ts";
import { MediaLibrary } from "./media.ts";
import { MessageExports } from "./message-exports.ts";
import { MessageSuggestions } from "./message-suggestions.ts";
import { Notes } from "./notes.ts";
import { NotesFolders } from "./notes-folders.ts";
import { Generations } from "./generations.ts";
import { Processes } from "./processes.ts";
import { Projects } from "./projects.ts";
import { PullRequests } from "./pull-requests.ts";
import { References } from "./references.ts";
import { Repositories } from "./repositories.ts";
import { EntrySearch } from "./search.ts";
import { SourceWatch } from "./source-watch.ts";
import { StepEndings } from "./step-endings.ts";
import { Usage, UsageSamplerLive } from "./usage.ts";
import { Worktrees } from "./worktrees.ts";

export * from "./agent-access/approvals.ts";
export { answersForAgent } from "./agent-access/questions.ts";
export * from "./agent-tools/agent-tools.ts";
export * from "./agent-tools/instructions.ts";
export * from "./agents.ts";
export * from "./entry-index.ts";
export * from "./ignore-rules.ts";
export * from "./catalog.ts";
export * from "./chat-files.ts";
export * from "./chat-images.ts";
export * from "./chat-titles.ts";
export * from "./chats.ts";
export * from "./comparisons.ts";
export { continuationOf } from "./continuation.ts";
export * from "./entries.ts";
export * from "./favorites.ts";
export * from "./files.ts";
export * from "./links.ts";
export * from "./media.ts";
export * from "./message-exports.ts";
export * from "./message-suggestions.ts";
export * from "./notes.ts";
export * from "./notes-folders.ts";
export * from "./ports.ts";
export * from "./projects.ts";
export * from "./pull-requests.ts";
export * from "./references.ts";
export * from "./repositories.ts";
export * from "./search.ts";
export * from "./source-watch.ts";
export * from "./usage.ts";
export * from "./worktrees.ts";

export const CoreLive = Layer.mergeAll(
  AgentProviders.layer,
  UsageSamplerLive,
  IndexerLive,
  CatalogerLive,
  ChatCleanupsLive,
  FavoriteFollowerLive,
).pipe(
  Layer.provideMerge(Layer.mergeAll(MessageExports.layer, PullRequests.layer, Usage.layer)),
  Layer.provideMerge(
    Chats.layer.pipe(
      Layer.provide([AgentTools.layer, AgentWorkspaces.layer]),
      Layer.merge(AppBadgeUpdaterLive),
      Layer.provide([Approvals.layer, Processes.layer, Generations.layer]),
      Layer.provide(StepEndings.layer),
    ),
  ),
  Layer.provideMerge(
    Layer.mergeAll(
      ChatImages.layer,
      ChatPages.layer,
      ChatTitles.layer,
      Cleanups.layer,
      Comparisons.layer,
      CopyHeads.layer,
      MessageSuggestions.layer,
      Notes.layer,
      Worktrees.layer,
    ),
  ),
  Layer.provideMerge(
    Layer.mergeAll(ChatFiles.layer, CopyPullRequests.layer, Entries.layer, References.layer),
  ),
  Layer.provideMerge(Links.layer),
  Layer.provideMerge(Files.layer),
  Layer.provideMerge(Layer.mergeAll(Favorites.layer, NotesFolders.layer, Repositories.layer)),
  Layer.provideMerge(EntrySearch.layer),
  Layer.provideMerge(MediaLibrary.layer),
  Layer.provideMerge(Catalog.layer),
  Layer.provideMerge(SourceWatch.layer),
  Layer.provideMerge(EntryIndex.layer),
  Layer.provideMerge(IgnoreRules.layer),
  Layer.provideMerge(Projects.layer),
);
