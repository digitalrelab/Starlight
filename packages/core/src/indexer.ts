import type { EntryId, EntryRef, Project } from "@starlight/contracts";
import { Array as Arr, type Duration, Effect, Equal, FiberMap, Layer, Option, Ref, Stream } from "effect";
import { EntryIndex } from "./entry-index.ts";
import { type IgnoreMatcher, IgnoreRules } from "./ignore-rules.ts";
import { keepRunning } from "./keep-running.ts";
import { type Checkpoint, CheckpointStore, resync, type SourceChange, type SourceDriver } from "./ports.ts";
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

    const ifCurrent = (checkpoint: Option.Option<Checkpoint>) =>
      Effect.map(rules.patterns, (patterns) =>
        Option.filter(checkpoint, (candidate) => Equal.equals(candidate.patterns, patterns)),
      );

    const reconcile = Effect.fnUntraced(function* (
      root: Root,
      directories: ReadonlyArray<EntryId>,
      deep: boolean,
      checkpoint: Option.Option<Checkpoint>,
    ) {
      yield* checkpoints.remove(root.ref);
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
      const current = yield* ifCurrent(checkpoint);
      if (Option.isSome(current)) yield* checkpoints.save(root.ref, current.value);
    });

    const reconcileChanges = Effect.fnUntraced(function* (root: Root, changes: ReadonlyArray<SourceChange>) {
      const directories = changedDirectories(root, yield* rules.matcher, changes);
      if (directories.length === 0) return;
      yield* reconcile(root, directories, false, yield* checkpoints.get(root.ref));
    });

    const catchUp = Effect.fnUntraced(function* (root: Root) {
      const patterns = yield* rules.patterns;
      const next = Option.map(
        yield* Effect.option(root.driver.checkpoint(root.ref.id)),
        (token): Checkpoint => ({ token, patterns }),
      );
      const saved = yield* ifCurrent(yield* checkpoints.get(root.ref));
      const missed = Option.isSome(saved)
        ? yield* root.driver.changesSince(root.ref.id, saved.value.token)
        : resync;
      const deep = missed._tag === "Resync";
      const directories = deep ? [root.ref.id] : changedDirectories(root, yield* rules.matcher, [missed]);
      yield* reconcile(root, directories, deep, next);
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
        keepRunning(`Indexing ${root.ref.id}`),
      );

    const resolve = (refs: Iterable<EntryRef>) =>
      Effect.map(
        Effect.forEach(refs, (ref) =>
          Effect.option(Effect.map(projects.driverFor(ref.source), (driver): Root => ({ ref, driver }))),
        ),
        (resolved) => new Map(Arr.getSomes(resolved).map((root) => [keyOf(root.ref), root])),
      );

    const rootsOf = Effect.fnUntraced(function* (all: ReadonlyArray<Project>, ignores: IgnoreMatcher) {
      const covers = coverage(ignores);
      const roots = yield* resolve(all.flatMap(({ mounts }) => mounts.map(({ root }) => root)));
      const candidates = [...roots.values()];
      return new Map(
        [...roots].filter(([, root]) => !candidates.some((other) => other !== root && covers(other, root))),
      );
    });

    const applied = yield* Ref.make({
      roots: yield* resolve([...(yield* index.roots), ...(yield* checkpoints.roots)]),
      ignores: yield* rules.matcher,
    });

    const apply = Effect.fnUntraced(function* (all: ReadonlyArray<Project>) {
      const previous = yield* Ref.get(applied);
      const ignores = yield* rules.matcher;
      const covers = coverage(ignores);
      const next = yield* rootsOf(all, ignores);
      const remaining = [...next.values()];
      yield* Ref.set(
        active,
        remaining.map(({ ref }) => ref),
      );
      for (const [key, root] of previous.roots) {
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
        yield* FiberMap.run(fibers, key, { onlyIfMissing: ignores === previous.ignores })(follow(root));
      }
      yield* Ref.set(applied, { roots: next, ignores });
    });

    yield* Stream.merge(
      projects.watchAll,
      Stream.mapEffect(rules.changes, () => projects.list),
    ).pipe(Stream.runForEach(apply), keepRunning("Tracking project folders"), Effect.forkScoped);
  }),
);
