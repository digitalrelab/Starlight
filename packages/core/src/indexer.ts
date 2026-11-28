import type { EntryId, EntryRef, Project } from "@starlight/contracts";
import { Array as Arr, type Duration, Effect, Equal, FiberMap, Layer, Option, Ref, Stream } from "effect";
import { EntryIndex } from "./entry-index.ts";
import { type IgnoreMatcher, IgnoreRules } from "./ignore-rules.ts";
import { keepRunning } from "./keep-running.ts";
import { CheckpointStore, resync, type SourceChange, type SourceDriver } from "./ports.ts";
import { Projects } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const SYNC_CONCURRENCY = 8;
const CHANGE_BATCH = 256;
const CHANGE_WINDOW: Duration.Input = "250 millis";
const CHECKPOINT_INTERVAL: Duration.Input = "5 minutes";

interface Root {
  readonly ref: EntryRef;
  readonly driver: SourceDriver;
}

const keyOf = ({ source, id }: EntryRef) => JSON.stringify([source, id]);

const buried = (ignores: IgnoreMatcher, root: Root, id: EntryId) =>
  root.driver.trail(root.ref.id, id).some(({ name }) => ignores(name));

const coverage = (ignores: IgnoreMatcher) => (outer: Root, inner: Root) =>
  outer.ref.source === inner.ref.source &&
  outer.driver.contains(outer.ref.id, inner.ref.id) &&
  !buried(ignores, outer, inner.ref.id);

const changedDirectories = (root: Root, ignores: IgnoreMatcher, changes: ReadonlyArray<SourceChange>) =>
  [...new Set(changes.flatMap((change) => (change._tag === "Changed" ? change.directories : [])))].filter(
    (id) => !buried(ignores, root, id),
  );

export const IndexerLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const projects = yield* Projects;
    const index = yield* EntryIndex;
    const rules = yield* IgnoreRules;
    const sourceWatch = yield* SourceWatch;
    const checkpoints = yield* CheckpointStore;
    const fibers = yield* FiberMap.make<string>();
    const active = yield* Ref.make<ReadonlyArray<EntryRef>>([]);

    const reconcile = Effect.fnUntraced(function* (
      root: Root,
      directories: ReadonlyArray<EntryId>,
      deep: boolean,
    ) {
      const roots = (yield* Ref.get(active)).flatMap(({ source, id }) =>
        source === root.ref.source ? [id] : [],
      );
      const missing: Array<EntryId> = [];
      let frontier = directories;
      while (frontier.length > 0) {
        const synced = yield* Effect.forEach(
          frontier,
          (id) => index.sync(root.driver, { source: root.ref.source, id }, deep, roots),
          { concurrency: SYNC_CONCURRENCY },
        );
        missing.push(...synced.flatMap((result) => result.missing));
        frontier = synced.flatMap((result) => result.subdirectories);
      }
      yield* index.forget(root.ref.source, missing);
    });

    const reconcileChanges = (root: Root, changes: ReadonlyArray<SourceChange>) =>
      Effect.flatMap(rules.matcher, (ignores) =>
        reconcile(root, changedDirectories(root, ignores, changes), false),
      );

    const catchUp = Effect.fnUntraced(function* (root: Root) {
      const patterns = yield* rules.patterns;
      const next = yield* Effect.option(root.driver.checkpoint(root.ref.id));
      const saved = Option.filter(yield* checkpoints.get(root.ref), (checkpoint) =>
        Equal.equals(checkpoint.patterns, patterns),
      );
      const missed = Option.isSome(saved)
        ? yield* root.driver.changesSince(root.ref.id, saved.value.token)
        : resync;
      yield* missed._tag === "Resync"
        ? reconcile(root, [root.ref.id], true)
        : reconcileChanges(root, [missed]);
      yield* Option.match(next, {
        onNone: () => checkpoints.remove(root.ref),
        onSome: (token) => checkpoints.save(root.ref, { token, patterns }),
      });
    });

    const checkpointDue = (root: Root) =>
      Stream.tick(CHECKPOINT_INTERVAL).pipe(
        Stream.drop(1),
        Stream.filterEffect(() => Effect.map(checkpoints.get(root.ref), Option.isSome)),
        Stream.as(resync),
      );

    const follow = (root: Root) =>
      Stream.merge(sourceWatch.changes(root.ref), checkpointDue(root)).pipe(
        Stream.groupedWithin(CHANGE_BATCH, CHANGE_WINDOW),
        Stream.runForEach((changes) =>
          changes.some((change) => change._tag === "Resync")
            ? catchUp(root)
            : reconcileChanges(root, changes),
        ),
        Effect.tapCause(() =>
          checkpoints.remove(root.ref).pipe(keepRunning(`Removing the checkpoint of ${root.ref.id}`)),
        ),
        keepRunning(`Indexing ${root.ref.id}`),
      );

    const resolve = (refs: Iterable<EntryRef>) =>
      Effect.map(
        Effect.forEach(refs, (ref) =>
          Effect.option(Effect.map(projects.driverFor(ref.source), (driver): Root => ({ ref, driver }))),
        ),
        (resolved) => new Map(Arr.getSomes(resolved).map((root) => [keyOf(root.ref), root])),
      );

    const rootsOf = Effect.fnUntraced(function* (all: ReadonlyArray<Project>) {
      const covers = coverage(yield* rules.matcher);
      const roots = yield* resolve(all.flatMap(({ mounts }) => mounts.map(({ root }) => root)));
      const candidates = [...roots.values()];
      return new Map(
        [...roots].filter(([, root]) => !candidates.some((other) => other !== root && covers(other, root))),
      );
    });

    const indexed = yield* Ref.make<ReadonlyMap<string, Root>>(
      yield* resolve([...(yield* index.roots), ...(yield* checkpoints.roots)]),
    );

    const apply = Effect.fnUntraced(function* (next: ReadonlyMap<string, Root>, restart: boolean) {
      const covers = coverage(yield* rules.matcher);
      const remaining = [...next.values()];
      yield* Ref.set(
        active,
        remaining.map(({ ref }) => ref),
      );
      for (const [key, root] of yield* Ref.get(indexed)) {
        if (next.has(key)) continue;
        yield* FiberMap.remove(fibers, key);
        yield* checkpoints.remove(root.ref);
        if (remaining.some((other) => covers(other, root))) continue;
        yield* index.drop(
          root.ref,
          remaining.flatMap(({ ref }) => (ref.source === root.ref.source ? [ref.id] : [])),
        );
      }
      for (const [key, root] of next) {
        yield* FiberMap.run(fibers, key, { onlyIfMissing: !restart })(follow(root));
      }
      yield* Ref.set(indexed, next);
    });

    yield* Stream.merge(
      Stream.map(projects.watchAll, (all) => ({ all, restart: false })),
      Stream.mapEffect(rules.changes, () => Effect.map(projects.list, (all) => ({ all, restart: true }))),
    ).pipe(
      Stream.runForEach(({ all, restart }) => Effect.flatMap(rootsOf(all), (roots) => apply(roots, restart))),
      keepRunning("Tracking project folders"),
      Effect.forkScoped,
    );
  }),
);
