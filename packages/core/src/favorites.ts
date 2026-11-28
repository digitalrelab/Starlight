import {
  ChatNotFound,
  type EntryRef,
  type Favorite,
  type FavoriteError,
  type Mount,
  type ProjectId,
  type ProjectNotFound,
  type Reference,
  type SourceUnavailable,
} from "@starlight/contracts";
import { Array as Arr, Context, type Duration, Effect, Layer, Option, PubSub, Stream } from "effect";
import {
  AuditLog,
  ChatStore,
  CurrentActor,
  FavoriteStore,
  resync,
  type SourceDriver,
  type StoredFavorite,
} from "./ports.ts";
import { ownerOf, Projects, statIfExists } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const STAT_TIMEOUT: Duration.Input = "1 second";

const nameOf = (mounts: ReadonlyArray<Mount>, driver: SourceDriver, ref: EntryRef) =>
  mounts.find(({ root }) => root.source === ref.source && root.id === ref.id)?.name ??
  driver.trail(driver.parent(ref.id), ref.id).at(-1)?.name ??
  ref.id;

export class Favorites extends Context.Service<
  Favorites,
  {
    readonly list: (projectId: ProjectId) => Effect.Effect<ReadonlyArray<Favorite>, ProjectNotFound>;
    readonly add: (
      projectId: ProjectId,
      target: Reference,
    ) => Effect.Effect<void, FavoriteError, CurrentActor>;
    readonly remove: (projectId: ProjectId, target: Reference) => Effect.Effect<void, never, CurrentActor>;
    readonly relocate: (driver: SourceDriver, from: EntryRef, to: EntryRef) => Effect.Effect<void>;
    readonly forget: (driver: SourceDriver, ref: EntryRef) => Effect.Effect<void>;
    readonly watch: (projectId: ProjectId) => Stream.Stream<ReadonlyArray<Favorite>, ProjectNotFound>;
  }
>()("@starlight/core/Favorites") {
  static readonly layer = Layer.effect(Favorites)(
    Effect.gen(function* () {
      const store = yield* FavoriteStore;
      const chats = yield* ChatStore;
      const projects = yield* Projects;
      const sourceWatch = yield* SourceWatch;
      const audit = yield* AuditLog;
      const changes = yield* PubSub.unbounded<void>();

      const changed = PubSub.publish(changes, undefined);

      const describe = Effect.fnUntraced(function* (
        mounts: ReadonlyArray<Mount>,
        favorite: StoredFavorite,
      ): Effect.fn.Return<Favorite, SourceUnavailable> {
        if (favorite._tag === "Chat") return favorite;
        const { ref } = favorite;
        const driver = yield* projects.driverFor(ref.source);
        const found = yield* statIfExists(driver, ref).pipe(
          Effect.map(Option.getOrNull),
          Effect.timeout(STAT_TIMEOUT),
          Effect.orElseSucceed(() => favorite),
        );
        const { key, kind } = found ?? favorite;
        if (key !== favorite.key || kind !== favorite.kind) yield* store.identify(ref, { key, kind });
        return {
          _tag: "Entry",
          ref,
          directory: { source: ref.source, id: driver.parent(ref.id) },
          name: nameOf(mounts, driver, ref),
          kind,
          missing: found === null,
        };
      });

      const list = Effect.fn("Favorites.list")(function* (projectId: ProjectId) {
        const { mounts } = yield* projects.get(projectId);
        const described = yield* Effect.forEach(
          yield* store.list(projectId),
          (favorite) => Effect.option(describe(mounts, favorite)),
          { concurrency: "unbounded" },
        );
        return Arr.getSomes(described);
      });

      const toStored = Effect.fnUntraced(function* (
        projectId: ProjectId,
        target: Reference,
      ): Effect.fn.Return<StoredFavorite, FavoriteError> {
        if (target._tag === "Entry") {
          const { entry } = yield* projects.locateEntry(projectId, target.ref);
          return { ...target, key: entry.key, kind: entry.kind };
        }
        const owned = yield* chats.list(projectId);
        if (!owned.some(({ id }) => id === target.id)) return yield* new ChatNotFound({ chatId: target.id });
        return target;
      });

      const recordChange = Effect.fnUntraced(function* (
        action: string,
        projectId: ProjectId,
        target: Reference,
      ) {
        yield* audit.record({
          actor: yield* CurrentActor,
          action,
          target: JSON.stringify({ projectId, favorite: target }),
        });
        yield* changed;
      });

      const within = (driver: SourceDriver, { source, id }: EntryRef) =>
        Effect.map(store.entries, (entries) =>
          entries.filter(({ ref }) => ref.source === source && driver.contains(id, ref.id)),
        );

      const sourceChanges = (projectId: ProjectId) =>
        projects.watch(projectId).pipe(
          Stream.map(({ mounts }) => mounts),
          Stream.changes,
          Stream.switchMap((mounts) =>
            Stream.mergeAll(
              [Stream.make(resync), ...mounts.map(({ root }) => Stream.ignore(sourceWatch.changes(root)))],
              { concurrency: "unbounded" },
            ),
          ),
        );

      return Favorites.of({
        list,
        add: Effect.fn("Favorites.add")(function* (projectId, target) {
          yield* store.add(projectId, yield* toStored(projectId, target));
          yield* recordChange("AddFavorite", projectId, target);
        }),
        remove: Effect.fn("Favorites.remove")(function* (projectId, target) {
          yield* store.remove(projectId, target);
          yield* recordChange("RemoveFavorite", projectId, target);
        }),
        relocate: Effect.fn("Favorites.relocate")(function* (driver, from, to) {
          const entries = yield* within(driver, from);
          if (entries.length === 0) return;
          const owners = new Map((yield* projects.list).map((project) => [project.id, project]));
          yield* store.relocate(
            entries.flatMap(({ projectId, ref }) => {
              const moved = {
                source: to.source,
                id: driver.resolve(to.id, driver.relative(from.id, ref.id)),
              };
              const project = owners.get(projectId);
              return project && ownerOf([project], driver, moved) ? [{ projectId, ref, to: moved }] : [];
            }),
          );
          yield* changed;
        }),
        forget: Effect.fn("Favorites.forget")(function* (driver, ref) {
          const forgotten = yield* within(driver, ref);
          if (forgotten.length === 0) return;
          yield* store.forget(forgotten);
          yield* changed;
        }),
        watch: (projectId) =>
          Stream.unwrap(
            Effect.map(PubSub.subscribe(changes), (subscription) =>
              Stream.merge(Stream.fromSubscription(subscription), sourceChanges(projectId)).pipe(
                Stream.buffer({ capacity: 1, strategy: "sliding" }),
                Stream.mapEffect(() => list(projectId)),
                Stream.changes,
              ),
            ),
          ),
      });
    }),
  );
}
