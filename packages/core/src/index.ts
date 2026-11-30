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
import { ChatImages } from "./chat-images.ts";
import { ChatTitles } from "./chat-titles.ts";
import { Chats } from "./chats.ts";
import { Cleanups } from "./cleanups.ts";
import { Entries } from "./entries.ts";
import { FavoriteFollowerLive, Favorites } from "./favorites.ts";
import { Files } from "./files.ts";
import { IndexerLive } from "./indexer.ts";
import { Links } from "./links.ts";
import { LiveCards } from "./live-cards.ts";
import { MediaLibrary } from "./media.ts";
import { Projects } from "./projects.ts";
import { References } from "./references.ts";
import { Repositories } from "./repositories.ts";
import { EntrySearch } from "./search.ts";
import { SourceWatch } from "./source-watch.ts";
import { Usage, UsageSamplerLive } from "./usage.ts";
import { Worktrees } from "./worktrees.ts";

export * from "./agent-access/approvals.ts";
export * from "./agent-tools/agent-tools.ts";
export * from "./agent-tools/instructions.ts";
export * from "./agents.ts";
export * from "./entry-index.ts";
export * from "./ignore-rules.ts";
export * from "./catalog.ts";
export * from "./chat-images.ts";
export * from "./chat-titles.ts";
export * from "./chats.ts";
export * from "./entries.ts";
export * from "./favorites.ts";
export * from "./files.ts";
export * from "./links.ts";
export * from "./live-card-target.ts";
export * from "./live-cards.ts";
export * from "./media.ts";
export * from "./ports.ts";
export * from "./projects.ts";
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
  Layer.provideMerge(Usage.layer),
  Layer.provideMerge(
    Chats.layer.pipe(
      Layer.provide([AgentTools.layer, AgentWorkspaces.layer]),
      Layer.merge(AppBadgeUpdaterLive),
      Layer.provide([Approvals.layer, LiveCards.layer]),
    ),
  ),
  Layer.provideMerge(Layer.mergeAll(ChatImages.layer, ChatTitles.layer, Cleanups.layer, Worktrees.layer)),
  Layer.provideMerge(Layer.mergeAll(Entries.layer, References.layer)),
  Layer.provideMerge(Links.layer),
  Layer.provideMerge(Files.layer),
  Layer.provideMerge(Layer.mergeAll(Favorites.layer, Repositories.layer)),
  Layer.provideMerge(EntrySearch.layer),
  Layer.provideMerge(MediaLibrary.layer),
  Layer.provideMerge(Catalog.layer),
  Layer.provideMerge(SourceWatch.layer),
  Layer.provideMerge(EntryIndex.layer),
  Layer.provideMerge(IgnoreRules.layer),
  Layer.provideMerge(Projects.layer),
);
