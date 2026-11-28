import {
  ChatNotFound,
  type EntryId,
  type EntryRef,
  type Favorite,
  type FavoriteError,
  type Project,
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
  EntryStore,
  type FavoriteEntry,
  FavoriteStore,
  resync,
  type SourceDriver,
  type SourceIdentity,
  type StoredFavorite,
} from "./ports.ts";
import { EntryIndex } from "./entry-index.ts";
import { locationIn, Projects, statIfExists } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const STAT_TIMEOUT: Duration.Input = "1 second";
const SETTLE: Duration.Input = "500 millis";

const isSame = (a: SourceIdentity, b: SourceIdentity) =>
  a.key === b.key && a.kind === b.kind && a.createdAt === b.createdAt;

const nameOf = ({ mounts }: Project, driver: SourceDriver, ref: EntryRef) =>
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
    readonly followMoves: Effect.Effect<void>;
    readonly watch: (projectId: ProjectId) => Stream.Stream<ReadonlyArray<Favorite>, ProjectNotFound>;
  }
>()("@starlight/core/Favorites") {
  static readonly layer = Layer.effect(Favorites)(
    Effect.gen(function* () {
      const store = yield* FavoriteStore;
      const entries = yield* EntryStore;
      const chats = yield* ChatStore;
      const projects = yield* Projects;
      const sourceWatch = yield* SourceWatch;
      const audit = yield* AuditLog;
      const changes = yield* PubSub.unbounded<void>();

      const changed = PubSub.publish(changes, undefined);

      const inspect = Effect.fnUntraced(function* (
        driver: SourceDriver,
        { ref, ...known }: Pick<FavoriteEntry, "ref"> & SourceIdentity,
      ) {
        const found = yield* statIfExists(driver, ref).pipe(
          Effect.map(Option.getOrNull),
          Effect.timeout(STAT_TIMEOUT),
          Effect.orElseSucceed(() => known),
        );
        if (found && !isSame(found, known)) yield* store.identify(ref, found);
        return found;
      });

      const describe = Effect.fnUntraced(function* (
        project: Project,
        favorite: StoredFavorite,
      ): Effect.fn.Return<Favorite, SourceUnavailable> {
        if (favorite._tag === "Chat") return favorite;
        const { ref } = favorite;
        const driver = yield* projects.driverFor(ref.source);
        const found = yield* inspect(driver, favorite);
        const { kind } = found ?? favorite;
        return {
          _tag: "Entry",
          ref,
          name: nameOf(project, driver, ref),
          kind,
          location: locationIn(project, driver, { ref, kind }),
          missing: found === null,
        };
      });

      const list = Effect.fn("Favorites.list")(function* (projectId: ProjectId) {
        const project = yield* projects.get(projectId);
        const described = yield* Effect.forEach(
          yield* store.list(projectId),
          (favorite) => Effect.option(describe(project, favorite)),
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
          const { key, kind, createdAt } = entry;
          return { ...target, key, kind, createdAt };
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
        Effect.map(store.entries, (favorites) =>
          favorites.filter(({ ref }) => ref.source === source && driver.contains(id, ref.id)),
        );

      const isInProject = (projectId: ProjectId, ref: EntryRef) =>
        projects.pathsIn(projectId).pipe(
          Effect.map((pathOf) => pathOf(ref) !== null),
          Effect.orElseSucceed(() => false),
        );

      const isInPlace = Effect.fnUntraced(function* (
        driver: SourceDriver,
        favorite: FavoriteEntry & SourceIdentity,
      ) {
        if (!(yield* inspect(driver, favorite))) return false;
        return yield* driver.canonicalize(favorite.ref.id).pipe(
          Effect.timeout(STAT_TIMEOUT),
          Effect.map((id) => id === favorite.ref.id),
          Effect.orElseSucceed(() => true),
        );
      });

      const isAt = (driver: SourceDriver, id: EntryId, identity: SourceIdentity) =>
        Effect.all([driver.canonicalize(id), driver.stat(id)]).pipe(
          Effect.timeout(STAT_TIMEOUT),
          Effect.map(([canonical, found]) => canonical === id && isSame(found, identity)),
          Effect.orElseSucceed(() => false),
        );

      const findMoved = Effect.fnUntraced(function* (favorite: FavoriteEntry & SourceIdentity) {
        const { projectId, ref, key } = favorite;
        const driver = yield* projects.driverFor(ref.source);
        if (yield* isInPlace(driver, favorite)) return [];
        const candidates = (yield* entries.visibleWithKey(ref.source, key)).map(({ id }) => ({
          source: ref.source,
          id,
        }));
        const [to, ...others] = yield* Effect.filter(candidates, (candidate) =>
          Effect.flatMap(isInProject(projectId, candidate), (covered) =>
            covered ? isAt(driver, candidate.id, favorite) : Effect.succeed(false),
          ),
        );
        return to && others.length === 0 ? [{ projectId, ref, to }] : [];
      });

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
          const affected = yield* within(driver, from);
          if (affected.length === 0) return;
          const relocations = affected.map(({ projectId, ref }) => ({
            projectId,
            ref,
            to: { source: to.source, id: driver.resolve(to.id, driver.relative(from.id, ref.id)) },
          }));
          yield* store.relocate(
            yield* Effect.filter(relocations, ({ projectId, to: moved }) => isInProject(projectId, moved)),
          );
          yield* changed;
        }),
        forget: Effect.fn("Favorites.forget")(function* (driver, ref) {
          const forgotten = yield* within(driver, ref);
          if (forgotten.length === 0) return;
          yield* store.forget(forgotten);
          yield* changed;
        }),
        followMoves: Effect.gen(function* () {
          const moved = yield* Effect.forEach(
            yield* store.entries,
            (favorite) => findMoved(favorite).pipe(Effect.orElseSucceed(() => [])),
            { concurrency: "unbounded" },
          );
          const relocations = moved.flat();
          if (relocations.length === 0) return;
          yield* store.relocate(relocations);
          yield* changed;
        }).pipe(Effect.withSpan("Favorites.followMoves")),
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

export const FavoriteFollowerLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const favorites = yield* Favorites;
    const index = yield* EntryIndex;
    const projects = yield* Projects;
    yield* Stream.merge(index.changes, projects.watchAll).pipe(
      Stream.debounce(SETTLE),
      Stream.runForEach(() => favorites.followMoves),
      Effect.catchCause((cause) => Effect.logWarning("Following favorites stopped", cause)),
      Effect.forkScoped,
    );
  }),
);
