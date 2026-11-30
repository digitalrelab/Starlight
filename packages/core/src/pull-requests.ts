import {
  copyIdOf,
  entryKey,
  type EntryRef,
  type ProjectId,
  type PullRequest,
  type PullRequestNotice,
  type PullRequestsUnavailable,
} from "@starlight/contracts";
import { Array as Arr, Context, Duration, Effect, Layer, Option, Stream } from "effect";
import { Chats } from "./chats.ts";
import { CopyHeads } from "./copy-heads.ts";
import { type FoundPullRequest, PullRequestHost } from "./ports.ts";
import { Repositories } from "./repositories.ts";
import { Worktrees } from "./worktrees.ts";

const SETTLE_DELAY = Duration.seconds(3);

const MOST_URGENT_FIRST: ReadonlyArray<PullRequestNotice> = [
  "conflict",
  "checksFailed",
  "changesRequested",
  "ready",
];

interface CopyBranch {
  readonly repository: EntryRef;
  readonly branch: string;
}

const isOpen = ({ state }: FoundPullRequest) => state === "open" || state === "draft";

const currentOf = (
  newestFirst: ReadonlyArray<FoundPullRequest>,
  tip: string | undefined,
): ReadonlyArray<PullRequest> => {
  const found = newestFirst.find(isOpen) ?? newestFirst[0];
  if (!found) return [];
  const { commits, notices, ...pullRequest } = found;
  const includesTip = tip !== undefined && commits.includes(tip);
  if (!isOpen(found) && !includesTip) return [];
  const notice = MOST_URGENT_FIRST.find(
    (each) => notices.includes(each) && (each !== "ready" || includesTip),
  );
  return [{ ...pullRequest, notice: notice ?? null }];
};

export class PullRequests extends Context.Service<
  PullRequests,
  {
    readonly list: (
      projectId: ProjectId,
    ) => Effect.Effect<ReadonlyArray<PullRequest>, PullRequestsUnavailable>;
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

      const branchesOf = Effect.fnUntraced(function* (projectId: ProjectId) {
        const branches = yield* Effect.forEach(yield* chats.list, (chat) => {
          const copy = copyIdOf(chat);
          const { head } = chat;
          if (chat.projectId !== projectId || copy === null || head?._tag !== "Branch")
            return Effect.succeedNone;
          return Effect.map(
            worktrees.find(copy),
            Option.map(({ repository }): CopyBranch => ({ repository, branch: head.name })),
          );
        });
        return Arr.getSomes(branches);
      });

      const listIn = Effect.fnUntraced(
        function* (root: EntryRef, branches: ReadonlyArray<string>) {
          const opened = yield* repositories.open(root);
          if (Option.isNone(opened)) return [];
          const { driver, repository, allowed } = opened.value;
          const found = yield* host.find(yield* driver.remoteUrl(repository, allowed), branches);
          if (found.length === 0) return [];
          const tips = yield* driver.branchTips(repository, allowed, branches);
          return branches.flatMap((branch) =>
            currentOf(
              found.filter((pullRequest) => pullRequest.branch === branch),
              tips.get(branch),
            ),
          );
        },
        Effect.catchTags({
          RepositoryFailed: () => Effect.succeed([]),
          SettingsBlocked: () => Effect.succeed([]),
        }),
      );

      return PullRequests.of({
        list: Effect.fn("PullRequests.list")(function* (projectId) {
          const byRepository = Map.groupBy(yield* branchesOf(projectId), ({ repository }) =>
            entryKey(repository),
          );
          const listed = yield* Effect.forEach(byRepository.values(), (group) =>
            Arr.isReadonlyArrayNonEmpty(group)
              ? listIn(group[0].repository, [...new Set(group.map(({ branch }) => branch))])
              : Effect.succeed([]),
          );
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
