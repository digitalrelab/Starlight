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
import { type FoundPullRequest, PullRequestHost } from "./ports.ts";
import { Repositories } from "./repositories.ts";
import { Worktrees } from "./worktrees.ts";

const SETTLE_DELAY = Duration.seconds(3);

const CHAT_BRANCH_LIMIT = 10;
const CHAT_CONCURRENCY = 8;

interface ChatBranches {
  readonly chatId: ChatId;
  readonly repository: EntryRef;
  readonly branches: ReadonlyArray<string>;
}

const pullRequestFor = (
  newestFirst: ReadonlyArray<FoundPullRequest>,
  tip: string | undefined,
): ReadonlyArray<PullRequest> => {
  const found = newestFirst.find(isOpenPullRequest) ?? newestFirst[0];
  if (!found) return [];
  const { commits, notices, ...pullRequest } = found;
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

      const branchesOf = Effect.fnUntraced(function* (chat: ChatSummary) {
        const { id: chatId, head } = chat;
        const copyId = copyIdOf(chat);
        const copy = copyId === null ? Option.none() : yield* worktrees.find(copyId);
        if (Option.isNone(copy)) return Option.none<ChatBranches>();
        const { repository, folder } = copy.value;
        const opened = yield* repositories.open(folder);
        const committed = Option.isSome(opened)
          ? yield* opened.value.driver.committedBranches(opened.value.repository)
          : [];
        const checkedOut = head?._tag === "Branch" ? [head.name] : [];
        const branches = Arr.dedupe([...checkedOut, ...committed]).slice(0, CHAT_BRANCH_LIMIT);
        return Option.some<ChatBranches>({ chatId, repository, branches });
      });

      const listIn = Effect.fnUntraced(
        function* (chatBranches: ReadonlyArray<ChatBranches>) {
          const branches = Arr.dedupe(chatBranches.flatMap((chat) => chat.branches));
          const [first] = chatBranches;
          if (!first || branches.length === 0) return [];
          const opened = yield* repositories.open(first.repository);
          if (Option.isNone(opened)) return [];
          const { driver, repository, allowed } = opened.value;
          const found = yield* host.find(yield* driver.remoteUrl(repository, allowed), branches);
          if (found.length === 0) return [];
          const tips = yield* driver.branchTips(repository, allowed, branches);
          const foundByBranch = Map.groupBy(found, ({ branch }) => branch);
          return chatBranches.flatMap((chat) =>
            chat.branches
              .flatMap((branch) => pullRequestFor(foundByBranch.get(branch) ?? [], tips.get(branch)))
              .map((pullRequest): ChatPullRequest => ({ ...pullRequest, chatId: chat.chatId })),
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
          const byRepository = Map.groupBy(Arr.getSomes(chatBranches), ({ repository }) =>
            entryKey(repository),
          );
          const listed = yield* Effect.forEach(byRepository.values(), listIn);
          return listed.flat();
        }),
        changes: Stream.merge(
          copyHeads.changes,
          Stream.map(chats.settledTurns, () => undefined),
        ).pipe(Stream.debounce(SETTLE_DELAY)),
      });
    }),
  );
}
