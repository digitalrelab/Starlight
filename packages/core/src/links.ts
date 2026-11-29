import {
  type Actor,
  type Condition,
  entryKey,
  type EntryRef,
  fileKindOf,
  type LinkUpdate,
  MAX_TEXT_BYTES,
  type Project,
} from "@starlight/contracts";
import { type Destination, destinationsIn, replaceDestinations } from "@starlight/markdown-syntax";
import {
  Array as Arr,
  Context,
  type Duration,
  Effect,
  Layer,
  Option,
  PubSub,
  Queue,
  Semaphore,
  Stream,
} from "effect";
import { EntryIndex } from "./entry-index.ts";
import { Files } from "./files.ts";
import { keepRunning } from "./keep-running.ts";
import { CurrentActor, EntryStore, versionOf } from "./ports.ts";
import { ownerOf, Projects, statIfExists } from "./projects.ts";
import { type MovedLink, type Relocation, trackRelocations } from "./relocations.ts";
import { decodeLossless, decodeText } from "./text.ts";

const MARKDOWN: Condition = { _tag: "Kind", kinds: ["markdown"] };
const CONCURRENCY = 16;
const RETRIES = 3;
const TIME_LIMIT: Duration.Input = "1 minute";

type Tracked = ReturnType<typeof trackRelocations>;

interface Batch {
  readonly tracked: Tracked;
  readonly owners: ReadonlyArray<Project>;
  readonly claims: Map<string, EntryRef>;
}

interface Followed extends Relocation {
  readonly actor: Actor;
}

export class Links extends Context.Service<
  Links,
  {
    readonly betweenUpdates: <A, E, R>(moving: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;
    readonly follow: (relocation: Relocation) => Effect.Effect<void, never, CurrentActor>;
    readonly updates: Stream.Stream<LinkUpdate>;
  }
>()("@starlight/core/Links") {
  static readonly layer = Layer.effect(Links)(
    Effect.gen(function* () {
      const store = yield* EntryStore;
      const index = yield* EntryIndex;
      const projects = yield* Projects;
      const files = yield* Files;
      const lock = yield* Semaphore.make(1);
      const pending = yield* Queue.unbounded<Followed>();
      const updates = yield* PubSub.unbounded<LinkUpdate>();

      const locate = Effect.fnUntraced(
        function* ({ from, to }: MovedLink) {
          const driver = yield* projects.driverFor(to.source);
          if (Option.isSome(yield* statIfExists(driver, to))) return to;
          const moved = yield* index.findMoved(driver, from);
          return Option.isSome(moved) ? { source: from.source, id: moved.value } : undefined;
        },
        Effect.orElseSucceed(() => undefined),
      );

      const plan = Effect.fnUntraced(function* ({ tracked, owners, claims }: Batch, document: EntryRef) {
        const driver = yield* projects.driverFor(document.source);
        const owner = ownerOf(owners, driver, document);
        if (!owner) return undefined;
        const { entry, read } = yield* files.open(owner.project.id, document);
        const file = JSON.stringify([document.source, entry.key]);
        if (!claims.has(file)) claims.set(file, document);
        if (claims.get(file) !== document || entry.size > MAX_TEXT_BYTES) return undefined;
        const bytes = yield* read(MAX_TEXT_BYTES);
        const links = tracked.linksIn(driver, { source: document.source, id: entry.id });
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
        return files.write(owner.project.id, document, content, versionOf(entry)).pipe(
          Effect.as(replacements.length),
          Effect.mapError((error) => ({ name: entry.name, error })),
        );
      });

      const documentsIn = Effect.fnUntraced(function* (
        tracked: Tracked,
        relocations: ReadonlyArray<Relocation>,
      ) {
        const found = yield* store.search({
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

      const update = Effect.fn("Links.update")(function* (relocations: ReadonlyArray<Relocation>) {
        const tracked = trackRelocations(relocations);
        const batch: Batch = { tracked, owners: yield* projects.list, claims: new Map() };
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
          yield* PubSub.publish(updates, {
            links,
            documents: updated.filter((count) => count > 0).length,
            failed,
            unchecked,
          });
      });

      const updateNext = Effect.gen(function* () {
        const first = yield* Queue.take(pending);
        const updating = Effect.flatMap(Queue.clear(pending), (rest) => update([first, ...rest]));
        yield* lock.withPermit(Effect.provideService(updating, CurrentActor, first.actor));
      });

      yield* updateNext.pipe(Effect.forever, keepRunning("Updating links"), Effect.forkScoped);

      return Links.of({
        betweenUpdates: (moving) => lock.withPermit(moving),
        follow: Effect.fnUntraced(function* (relocation) {
          yield* Queue.offer(pending, { ...relocation, actor: yield* CurrentActor });
        }),
        updates: Stream.fromPubSub(updates),
      });
    }),
  );
}
