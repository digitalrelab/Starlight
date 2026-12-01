import {
  type Comparison,
  ComparisonFailed,
  type EntryRef,
  type FileDiff,
  type ProjectId,
} from "@starlight/contracts";
import { Context, Duration, Effect, Layer, Option, PubSub, RcMap, Stream } from "effect";
import { CopyPullRequests } from "./copy-pull-requests.ts";
import { keepRunning } from "./keep-running.ts";
import { type CopyHistory, type GitError, ProjectStore } from "./ports.ts";
import { refreshed } from "./refreshed.ts";
import { type ReadableRepository, Repositories } from "./repositories.ts";

const MAX_LISTED_FILES = 500;
const MIN_REST = Duration.seconds(2);
const IDLE: Duration.Input = "5 seconds";

interface Target {
  readonly projectId: ProjectId;
  readonly directory: EntryRef;
}

const reasonOf = (error: GitError) =>
  error._tag === "SettingsBlocked"
    ? "Can’t show changes because of this repository’s Git settings."
    : error.message;

const compare = (repository: ReadableRepository, history: CopyHistory | null) =>
  repository.compare(history, MAX_LISTED_FILES).pipe(
    Effect.map(({ files, ...found }): Comparison => ({
      _tag: "Ready",
      ...found,
      files: files.map((file) => ({ ...file, ref: repository.refOf(file.path) })),
    })),
    Effect.catch((error) => Effect.succeed<Comparison>({ _tag: "Failed", message: reasonOf(error) })),
  );

export class Comparisons extends Context.Service<
  Comparisons,
  {
    readonly watch: (projectId: ProjectId, directory: EntryRef) => Stream.Stream<Comparison | null>;
    readonly diff: (
      projectId: ProjectId,
      directory: EntryRef,
      file: EntryRef,
      from: string,
    ) => Effect.Effect<FileDiff, ComparisonFailed>;
  }
>()("@starlight/core/Comparisons") {
  static readonly layer = Layer.effect(Comparisons)(
    Effect.gen(function* () {
      const repositories = yield* Repositories;
      const store = yield* ProjectStore;
      const copyPullRequests = yield* CopyPullRequests;

      const historyOf = Effect.fnUntraced(function* (projectId: ProjectId) {
        const copy = yield* store.findCopy(projectId);
        if (Option.isNone(copy)) return null;
        const { base, start } = copy.value;
        return { base, start, pullRequests: yield* copyPullRequests.list(projectId) };
      });

      const observe = ({ projectId, directory }: Target) =>
        repositories.follow(projectId, directory).pipe(
          Stream.switchMap(
            Option.match({
              onNone: (): Stream.Stream<Comparison | null> => Stream.make(null),
              onSome: (repository) =>
                refreshed(
                  Stream.merge(repository.updates, copyPullRequests.changes(projectId)),
                  Effect.flatMap(historyOf(projectId), (history) => compare(repository, history)),
                  MIN_REST,
                ),
            }),
          ),
          Stream.changes,
        );

      const feeds = yield* RcMap.make({
        idleTimeToLive: IDLE,
        lookup: Effect.fnUntraced(function* (target: Target) {
          const feed = yield* PubSub.sliding<Comparison | null>({ capacity: 1, replay: 1 });
          yield* observe(target).pipe(
            Stream.runForEach((comparison) => PubSub.publish(feed, comparison)),
            keepRunning(`Comparing ${target.directory.id}`),
            Effect.forkScoped,
          );
          return feed;
        }),
      });

      return Comparisons.of({
        watch: (projectId, directory) =>
          Stream.unwrap(Effect.map(RcMap.get(feeds, { projectId, directory }), Stream.fromPubSub)),
        diff: Effect.fn("Comparisons.diff")(function* (projectId, directory, file, from) {
          const found = yield* repositories.find(projectId, directory);
          if (Option.isNone(found) || !found.value.contains(file))
            return yield* new ComparisonFailed({ reason: "This file isn’t in the project’s repository." });
          return yield* found.value
            .compareFile(file, from)
            .pipe(Effect.mapError((error) => new ComparisonFailed({ reason: reasonOf(error) })));
        }),
      });
    }),
  );
}
