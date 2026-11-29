import {
  type Condition,
  entryKey,
  type EntryRef,
  fileKindOf,
  type FileVersion,
  type LinkUpdate,
  MAX_TEXT_BYTES,
  type Project,
  type SourceId,
  type SourceKey,
} from "@starlight/contracts";
import { type Destination, destinationsIn, replaceDestinations } from "@starlight/markdown-syntax";
import {
  Array as Arr,
  Context,
  type Duration,
  Effect,
  Layer,
  Option,
  Queue,
  Semaphore,
  Stream,
} from "effect";
import { EntryIndex } from "./entry-index.ts";
import { Files } from "./files.ts";
import { keepRunning } from "./keep-running.ts";
import { CurrentActor, EntryStore, type LinkMove, LinkUpdateStore, versionOf } from "./ports.ts";
import { ownerOf, Projects, statIfExists } from "./projects.ts";
import { type MovedLink, type Relocation, trackRelocations } from "./relocations.ts";
import { decodeLossless, decodeText } from "./text.ts";

const MARKDOWN: Condition = { _tag: "Kind", kinds: ["markdown"] };
const CONCURRENCY = 16;
const RETRIES = 3;
const MAX_ATTEMPTS = 3;
const TIME_LIMIT: Duration.Input = "1 minute";

const fileOf = (source: SourceId, key: SourceKey) => JSON.stringify([source, key]);

type Tracked = ReturnType<typeof trackRelocations>;

interface Batch {
  readonly tracked: Tracked;
  readonly owners: ReadonlyArray<Project>;
  readonly claims: Map<string, EntryRef>;
  readonly interrupted: Map<string, FileVersion>;
}

export class Links extends Context.Service<
  Links,
  {
    readonly betweenUpdates: <A, E, R>(moving: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;
    readonly follow: (move: LinkMove) => Effect.Effect<void, never, CurrentActor>;
    readonly updates: Stream.Stream<LinkUpdate>;
  }
>()("@starlight/core/Links") {
  static readonly layer = Layer.effect(Links)(
    Effect.gen(function* () {
      const entries = yield* EntryStore;
      const store = yield* LinkUpdateStore;
      const index = yield* EntryIndex;
      const projects = yield* Projects;
      const files = yield* Files;
      const lock = yield* Semaphore.make(1);
      const requests = yield* Queue.sliding<void>(1);
      const updates = yield* Queue.unbounded<LinkUpdate>();

      const locate = Effect.fnUntraced(
        function* ({ from, to }: MovedLink) {
          const driver = yield* projects.driverFor(to.source);
          if (Option.isSome(yield* statIfExists(driver, to))) return to;
          const moved = yield* index.findMoved(driver, from);
          return Option.isSome(moved) ? { source: from.source, id: moved.value } : undefined;
        },
        Effect.orElseSucceed(() => undefined),
      );

      const plan = Effect.fnUntraced(function* (
        { tracked, owners, claims, interrupted }: Batch,
        document: EntryRef,
      ) {
        const driver = yield* projects.driverFor(document.source);
        const owner = ownerOf(owners, driver, document);
        if (!owner) return undefined;
        const { entry, read } = yield* files.open(owner.project.id, document);
        const { source } = document;
        const { key } = entry;
        const version = versionOf(entry);
        const file = fileOf(source, key);
        if (!claims.has(file)) claims.set(file, document);
        if (claims.get(file) !== document || entry.size > MAX_TEXT_BYTES) return undefined;
        if ((interrupted.get(file) ?? version) !== version) return undefined;
        interrupted.delete(file);
        const bytes = yield* read(MAX_TEXT_BYTES);
        const links = tracked.linksIn(driver, { source, id: entry.id });
        const mayChange = links.mayChange(yield* decodeText(bytes));
        const decoded = mayChange ? yield* decodeLossless(bytes) : undefined;
        if (!decoded) return undefined;
        const replacements: Array<Destination> = [];
        for (const destination of destinationsIn(decoded.text)) {
          const link = links.moved(destination.url);
          const target = link && (yield* locate(link));
          const url = target && link.urlTo(target);
          if (url) replacements.push({ ...destination, url });
        }
        if (replacements.length === 0) return undefined;
        const content = yield* decoded.encode(replaceDestinations(decoded.text, replacements));
        return store.startWrite({ source, key, version }).pipe(
          Effect.andThen(files.write(owner.project.id, document, content, version)),
          Effect.as(replacements.length),
          Effect.mapError((error) => ({ name: entry.name, error })),
        );
      });

      const documentsIn = Effect.fnUntraced(function* (
        tracked: Tracked,
        relocations: ReadonlyArray<Relocation>,
      ) {
        const found = yield* entries.search({
          text: "",
          where: MARKDOWN,
          within: null,
          includeHidden: false,
          limit: Number.MAX_SAFE_INTEGER,
        });
        const indexed = found.map(({ source, id }): EntryRef => ({ source, id }));
        const documents = [...indexed, ...indexed.map(tracked.now), ...relocations.map(({ to }) => to)]
          .filter(({ id }) => fileKindOf(id) === "markdown")
          .map((ref) => [entryKey(ref), ref] as const);
        return [...new Map(documents).values()];
      });

      const update = Effect.fn("Links.update")(function* (
        moves: ReadonlyArray<LinkMove>,
        interrupted: Batch["interrupted"],
      ) {
        const relocations = yield* Effect.forEach(moves, ({ from, to }) =>
          Effect.map(projects.driverFor(from.source), (driver): Relocation => ({ driver, from, to })),
        );
        const tracked = trackRelocations(relocations);
        const batch: Batch = { tracked, owners: yield* projects.list, claims: new Map(), interrupted };
        const documents = yield* documentsIn(tracked, relocations);
        const updated: Array<number> = [];
        const failed: Array<string> = [];

        const updateDocument = (document: EntryRef) =>
          Effect.uninterruptibleMask((restore) =>
            restore(plan(batch, document)).pipe(
              Effect.orElseSucceed(() => undefined),
              Effect.flatMap((write) => write ?? Effect.succeed(0)),
              Effect.retry({ while: ({ error }) => error._tag === "VersionConflict", times: RETRIES }),
              Effect.match({
                onSuccess: (links) => void updated.push(links),
                onFailure: ({ name }) => void failed.push(name),
              }),
            ),
          );

        yield* Effect.forEach(documents, updateDocument, { concurrency: CONCURRENCY, discard: true }).pipe(
          Effect.timeoutOption(TIME_LIMIT),
        );

        const links = Arr.reduce(updated, 0, (sum, count) => sum + count);
        const unchecked = documents.length - updated.length - failed.length;
        if (links > 0 || failed.length > 0 || unchecked > 0)
          yield* Queue.offer(updates, {
            _tag: "Finished",
            links,
            documents: updated.filter((count) => count > 0).length,
            failed,
            unchecked,
          });
      });

      const reportUnfinished = Queue.offer(updates, { _tag: "Unfinished" });

      const updateSaved = Effect.gen(function* () {
        const { moves, writes } = yield* store.start;
        const [first] = moves;
        if (!first) return;
        const interrupted = new Map(
          writes.map(({ source, key, version }) => [fileOf(source, key), version] as const),
        );
        yield* first.attempts > MAX_ATTEMPTS
          ? reportUnfinished
          : update(moves, interrupted).pipe(
              Effect.provideService(CurrentActor, first.actor),
              Effect.tapCause((cause) => Effect.logWarning("Updating links failed", cause)),
              Effect.catchCause(() => reportUnfinished),
            );
        yield* store.finish;
      });

      yield* lock
        .withPermit(updateSaved)
        .pipe(
          Effect.andThen(Queue.take(requests)),
          Effect.forever,
          keepRunning("Updating links"),
          Effect.forkScoped({ startImmediately: true }),
        );

      return Links.of({
        betweenUpdates: (moving) => lock.withPermit(moving),
        follow: Effect.fnUntraced(function* (move) {
          yield* store.addMove(move, yield* CurrentActor);
          yield* Queue.offer(requests, undefined);
        }),
        updates: Stream.fromQueue(updates),
      });
    }),
  );
}
