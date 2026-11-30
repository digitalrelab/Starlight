import {
  type ChatId,
  type ChatPullRequest,
  type ChatSummary,
  copyIdOf,
  entryKey,
  type EntryRef,
  isOpenPullRequest,
  NOTICES_BY_URGENCY,
  type ProjectId,
  type PullRequest,
  type PullRequestsUnavailable,
} from "@starlight/contracts";
import { Array as Arr, Context, Duration, Effect, Layer, Option, Stream } from "effect";
import { Chats } from "./chats.ts";
import { CopyHeads } from "./copy-heads.ts";
import { MergedPullRequests } from "./merged-pull-requests.ts";
import { type FoundPullRequest, PullRequestHost } from "./ports.ts";
import { Repositories } from "./repositories.ts";
import { Worktrees } from "./worktrees.ts";

const SETTLE_DELAY = Duration.seconds(3);

const CHAT_BRANCH_LIMIT = 10;
const CHAT_CONCURRENCY = 8;

interface ChatBranches {
  readonly chatId: ChatId;
  readonly copyId: ProjectId;
  readonly repository: EntryRef;
  readonly branches: ReadonlyArray<string>;
}

const pullRequestFor = (
  newestFirst: ReadonlyArray<FoundPullRequest>,
  tip: string | undefined,
): ReadonlyArray<PullRequest> => {
  const found = newestFirst.find(isOpenPullRequest) ?? newestFirst[0];
  if (!found) return [];
  const { commits, notices, target: _, ...pullRequest } = found;
  const includesTip = tip !== undefined && commits.includes(tip);
  if (!isOpenPullRequest(found)) return includesTip ? [{ ...pullRequest, notice: null }] : [];
  const notice = NOTICES_BY_URGENCY.find((each) => notices[each] && (each !== "ready" || includesTip));
  return [{ ...pullRequest, notice: notice ?? null }];
};

export class PullRequests extends Context.Service<
  PullRequests,
  {
    readonly list: (
      projectId: ProjectId,
    ) => Effect.Effect<ReadonlyArray<ChatPullRequest>, PullRequestsUnavailable>;
    readonly changes: Stream.Stream<void>;
  }
>()("@starlight/core/PullRequests") {
  static readonly layer = Layer.effect(PullRequests)(
    Effect.gen(function* () {
      const chats = yield* Chats;
      const copyHeads = yield* CopyHeads;
      const worktrees = yield* Worktrees;
      const repositories = yield* Repositories;
      const host = yield* PullRequestHost;
      const mergedPullRequests = yield* MergedPullRequests;

      const branchesOf = Effect.fnUntraced(function* (chat: ChatSummary) {
        const { id: chatId, head } = chat;
        const copyId = copyIdOf(chat);
        const copy = copyId === null ? Option.none() : yield* worktrees.find(copyId);
        if (Option.isNone(copy)) return [];
        const { projectId, repository, folder } = copy.value;
        const opened = yield* repositories.open(folder);
        const recent = Option.isSome(opened)
          ? yield* opened.value.driver.recentBranches(opened.value.repository)
          : [];
        const current = head?._tag === "Branch" ? [head.name] : [];
        const branches = Arr.dedupe([...current, ...recent]).slice(0, CHAT_BRANCH_LIMIT);
        return [{ chatId, copyId: projectId, repository, branches }];
      });

      const listIn = Effect.fnUntraced(
        function* (chatBranches: ReadonlyArray<ChatBranches>) {
          const allBranches = Arr.dedupe(chatBranches.flatMap(({ branches }) => branches));
          const [first] = chatBranches;
          if (!first || allBranches.length === 0) return [];
          const opened = yield* repositories.open(first.repository);
          if (Option.isNone(opened)) return [];
          const { driver, repository, allowed } = opened.value;
          const found = yield* host.find(yield* driver.remoteUrl(repository, allowed), allBranches);
          if (found.length === 0) return [];
          const foundByBranch = Map.groupBy(found, ({ branch }) => branch);
          yield* Effect.forEach(
            chatBranches,
            ({ copyId, branches }) =>
              mergedPullRequests.record(
                copyId,
                branches
                  .flatMap((branch) => foundByBranch.get(branch) ?? [])
                  .filter(({ state }) => state === "merged"),
              ),
            { discard: true },
          );
          const tips = yield* driver.branchTips(repository, allowed, allBranches);
          return chatBranches.flatMap(({ chatId, branches }) =>
            branches
              .flatMap((branch) => pullRequestFor(foundByBranch.get(branch) ?? [], tips.get(branch)))
              .map((pullRequest): ChatPullRequest => ({ ...pullRequest, chatId })),
          );
        },
        Effect.catchTags({
          RepositoryFailed: () => Effect.succeed([]),
          SettingsBlocked: () => Effect.succeed([]),
        }),
      );

      return PullRequests.of({
        list: Effect.fn("PullRequests.list")(function* (projectId) {
          const chatsInProject = (yield* chats.list).filter((chat) => chat.projectId === projectId);
          const chatBranches = yield* Effect.forEach(chatsInProject, branchesOf, {
            concurrency: CHAT_CONCURRENCY,
          });
          const byRepository = Map.groupBy(chatBranches.flat(), ({ repository }) => entryKey(repository));
          const listed = yield* Effect.forEach(byRepository.values(), listIn);
          return listed.flat();
        }),
        changes: Stream.merge(copyHeads.changes, chats.settledTurns).pipe(
          Stream.debounce(SETTLE_DELAY),
          Stream.merge(repositories.settingChanges),
          Stream.map(() => undefined),
        ),
      });
    }),
  );
}
