import {
  type ChatId,
  type ChatPullRequest,
  type ChatSummary,
  copyIdOf,
  entryKey,
  type EntryRef,
  isMidReply,
  isOpenPullRequest,
  MergeFailed,
  type MergeRequest,
  NOTICES_BY_URGENCY,
  type ProjectId,
  type PullRequest,
  type PullRequestDetails,
  PullRequestDetailsUnavailable,
  type PullRequestsUnavailable,
} from "@starlight/contracts";
import { Array as Arr, Context, Duration, Effect, Layer, Option, Stream } from "effect";
import { Chats } from "./chats.ts";
import { CopyHeads } from "./copy-heads.ts";
import { CopyPullRequests } from "./copy-pull-requests.ts";
import { AuditLog, CurrentActor, type FoundPullRequest, PullRequestHost } from "./ports.ts";
import { Repositories } from "./repositories.ts";
import { Worktrees } from "./worktrees.ts";

const SETTLE_DELAY = Duration.seconds(3);

const CHAT_BRANCH_LIMIT = 10;
const CHAT_CONCURRENCY = 8;

const NOT_READY = "This pull request isn’t ready to merge anymore.";
const CHANGED = "This pull request has changed. Review it, then try again.";
const REPLYING = "Wait for the agent to finish replying, then try again.";
const UNCOMMITTED = "Some changes aren’t committed yet. Commit them, then try again.";
const MERGING = "This pull request is already being merged.";

interface ChatBranches {
  readonly chatId: ChatId;
  readonly copyId: ProjectId;
  readonly repository: EntryRef;
  readonly folder: EntryRef;
  readonly branches: ReadonlyArray<string>;
}

const pullRequestFor = (
  newestFirst: ReadonlyArray<FoundPullRequest>,
  tip: string | undefined,
): ReadonlyArray<PullRequest> => {
  const found = newestFirst.find(isOpenPullRequest) ?? newestFirst[0];
  if (!found) return [];
  const { branch, target, head, number, title, url, state, checking, commits, notices } = found;
  const pullRequest = { branch, target, head, number, title, url, state, checking, merge: null };
  const includesTip = tip !== undefined && commits.includes(tip);
  if (!isOpenPullRequest(found)) return includesTip ? [{ ...pullRequest, notice: null }] : [];
  const canMerge = includesTip && found.merge !== null;
  const notice = NOTICES_BY_URGENCY.find((each) => notices[each] && (each !== "ready" || canMerge));
  return [{ ...pullRequest, notice: notice ?? null, merge: notice === "ready" ? found.merge : null }];
};

const mergeKey = (copyId: ProjectId, number: number) => `${copyId}:${number}`;

export class PullRequests extends Context.Service<
  PullRequests,
  {
    readonly list: (
      projectId: ProjectId,
    ) => Effect.Effect<ReadonlyArray<ChatPullRequest>, PullRequestsUnavailable>;
    readonly details: (
      chatId: ChatId,
      number: number,
    ) => Effect.Effect<PullRequestDetails, PullRequestDetailsUnavailable>;
    readonly merge: (request: MergeRequest) => Effect.Effect<void, MergeFailed, CurrentActor>;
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
      const copyPullRequests = yield* CopyPullRequests;
      const audit = yield* AuditLog;
      const merging = new Set<string>();

      const reportMerges = (chatId: ChatId, copyId: ProjectId) =>
        Effect.gen(function* () {
          for (const merge of yield* copyPullRequests.unreportedMerges(copyId)) {
            if (yield* chats.reportMerge(chatId, merge))
              yield* copyPullRequests.markMergeReported(copyId, merge.number);
          }
        }).pipe(Effect.ignoreCause({ log: true }));

      const recordFound = Effect.fnUntraced(function* (
        { chatId, copyId, branches }: ChatBranches,
        foundByBranch: ReadonlyMap<string, ReadonlyArray<FoundPullRequest>>,
      ) {
        const found = branches.flatMap((branch) => foundByBranch.get(branch) ?? []);
        yield* copyPullRequests.record(
          copyId,
          found.filter(({ number }) => !merging.has(mergeKey(copyId, number))),
        );
        yield* reportMerges(chatId, copyId);
        const saved = yield* copyPullRequests.list(copyId);
        const merged = new Set(saved.flatMap(({ state, number }) => (state === "merged" ? [number] : [])));
        return Map.groupBy(
          found.map((each): FoundPullRequest =>
            merged.has(each.number) ? { ...each, state: "merged", checking: false } : each,
          ),
          ({ branch }) => branch,
        );
      });

      const findCopy = (chat: ChatSummary) => {
        const copyId = copyIdOf(chat);
        return copyId === null ? Effect.succeedNone : worktrees.find(copyId);
      };

      const branchesOf = Effect.fnUntraced(function* (chat: ChatSummary) {
        const { id: chatId, head } = chat;
        const copy = yield* findCopy(chat);
        if (Option.isNone(copy)) return [];
        const { projectId, repository, folder } = copy.value;
        const opened = yield* repositories.open(folder);
        const recent = Option.isSome(opened)
          ? yield* opened.value.driver.recentBranches(opened.value.repository)
          : [];
        const current = head?._tag === "Branch" ? [head.name] : [];
        const branches = Arr.dedupe([...current, ...recent]).slice(0, CHAT_BRANCH_LIMIT);
        return [{ chatId, copyId: projectId, repository, folder, branches }];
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
          const recorded = yield* Effect.forEach(chatBranches, (each) =>
            Effect.map(recordFound(each, foundByBranch), (current) => ({ ...each, current })),
          );
          const tips = yield* driver.branchTips(repository, allowed, allBranches);
          return recorded.flatMap(({ chatId, folder, branches, current }) =>
            branches
              .flatMap((branch) => pullRequestFor(current.get(branch) ?? [], tips.get(branch)))
              .map((pullRequest): ChatPullRequest => ({ ...pullRequest, chatId, folder })),
          );
        },
        Effect.catchTags({
          RepositoryFailed: () => Effect.succeed([]),
          SettingsBlocked: () => Effect.succeed([]),
        }),
      );

      const findChat = (chatId: ChatId) =>
        Effect.map(chats.list, (all) => all.find(({ id }) => id === chatId));

      const openForMerge = (ref: EntryRef) =>
        Effect.flatMap(
          repositories.open(ref),
          Option.match({
            onNone: () => Effect.fail(new MergeFailed({ reason: NOT_READY })),
            onSome: Effect.succeed,
          }),
        );

      const checkMerge = Effect.fnUntraced(
        function* (
          owner: ChatBranches,
          { chatId, head, target, method }: MergeRequest,
          find: Effect.Effect<ChatPullRequest | undefined, PullRequestsUnavailable>,
        ) {
          const current = yield* find;
          if (!current || !isOpenPullRequest(current)) return yield* new MergeFailed({ reason: NOT_READY });
          if (current.head !== head || current.target !== target)
            return yield* new MergeFailed({ reason: CHANGED });
          if (current.merge?._tag !== "Direct" || !current.merge.methods.includes(method))
            return yield* new MergeFailed({ reason: NOT_READY });
          const { driver, repository, allowed } = yield* openForMerge(owner.repository);
          const remoteUrl = yield* driver.remoteUrl(repository, allowed);
          const copy = yield* openForMerge(owner.folder);
          const { total } = yield* copy.driver.changes(
            copy.repository,
            copy.allowed,
            copy.repository.root,
            0,
          );
          const chat = yield* findChat(chatId);
          if (!chat) return yield* new MergeFailed({ reason: NOT_READY });
          if (isMidReply(chat.status)) return yield* new MergeFailed({ reason: REPLYING });
          return total > 0 ? yield* new MergeFailed({ reason: UNCOMMITTED }) : remoteUrl;
        },
        Effect.mapError(({ message }) => new MergeFailed({ reason: message })),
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
        details: Effect.fn("PullRequests.details")(
          function* (chatId, number) {
            const chat = yield* findChat(chatId);
            const copy = chat ? yield* findCopy(chat) : Option.none();
            const opened = Option.isSome(copy)
              ? yield* repositories.open(copy.value.repository)
              : Option.none();
            if (Option.isNone(opened)) return yield* new PullRequestDetailsUnavailable();
            const { driver, repository, allowed } = opened.value;
            return yield* host.details(yield* driver.remoteUrl(repository, allowed), number);
          },
          Effect.mapError(() => new PullRequestDetailsUnavailable()),
        ),
        merge: Effect.fn("PullRequests.merge")(function* (request) {
          const { chatId, number, head, method } = request;
          const chat = yield* findChat(chatId);
          const [owner] = chat ? yield* branchesOf(chat) : [];
          if (!owner) return yield* new MergeFailed({ reason: NOT_READY });
          const find = Effect.map(listIn([owner]), (listed) => listed.find((each) => each.number === number));
          const remoteUrl = yield* checkMerge(owner, request, find);
          const key = mergeKey(owner.copyId, number);
          if (merging.has(key)) return yield* new MergeFailed({ reason: MERGING });
          merging.add(key);
          yield* audit
            .record({
              actor: yield* CurrentActor,
              action: "MergePullRequest",
              target: JSON.stringify(request),
            })
            .pipe(
              Effect.andThen(host.merge(remoteUrl, { number, head, method })),
              Effect.andThen(copyPullRequests.recordUserMerge(owner.copyId, number)),
              Effect.andThen(reportMerges(chatId, owner.copyId)),
              Effect.ensuring(Effect.sync(() => merging.delete(key))),
              Effect.catchTag("MergeFailed", (failure) =>
                Effect.flatMap(
                  Effect.orElseSucceed(find, () => undefined),
                  (latest) => (latest?.state === "merged" ? Effect.void : Effect.fail(failure)),
                ),
              ),
            );
        }, Effect.uninterruptible),
        changes: Stream.merge(copyHeads.changes, chats.settledTurns).pipe(
          Stream.debounce(SETTLE_DELAY),
          Stream.merge(repositories.settingChanges),
          Stream.map(() => undefined),
        ),
      });
    }),
  );
}
