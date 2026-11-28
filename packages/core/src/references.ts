import type {
  EntryLocation,
  EntryMatch,
  EntryRef,
  LinkBase,
  PathNotFound,
  Project,
  ProjectId,
  ProjectNotFound,
  ReferenceMatch,
  SourceError,
  SourceUnavailable,
} from "@starlight/contracts";
import { Array as Arr, Context, Effect, Layer, Option } from "effect";
import { ChatStore, EntryStore, FileTokens, type SourceEntry } from "./ports.ts";
import { ownerOf, Projects, projectPathOf } from "./projects.ts";
import { EntrySearch } from "./search.ts";

const CHAT_LIMIT = 6;

const NO_PATHS: (ref: EntryRef) => string | null = () => null;

const rootsOf = (project: Project) =>
  project.mounts.map((mount): EntryMatch => ({
    ref: mount.root,
    location: {
      name: mount.name,
      kind: "directory",
      project: project.id,
      directory: mount.root,
      token: null,
    },
    folders: [project.name],
  }));

const sameRef = (a: EntryMatch, b: EntryMatch) => a.ref.source === b.ref.source && a.ref.id === b.ref.id;

export class References extends Context.Service<
  References,
  {
    readonly search: (
      query: string,
      preferred: ProjectId | null,
      includeHidden: boolean,
      relativeTo: LinkBase | null,
    ) => Effect.Effect<ReadonlyArray<ReferenceMatch>>;
    readonly locate: (ref: EntryRef) => Effect.Effect<EntryLocation, SourceUnavailable | SourceError>;
    readonly resolve: (
      base: LinkBase,
      path: string,
    ) => Effect.Effect<EntryRef, ProjectNotFound | SourceUnavailable | SourceError | PathNotFound>;
  }
>()("@starlight/core/References") {
  static readonly layer = Layer.effect(References)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const entrySearch = yield* EntrySearch;
      const chats = yield* ChatStore;
      const entries = yield* EntryStore;
      const tokens = yield* FileTokens;

      const tokenOf = (ref: EntryRef, entry: SourceEntry) =>
        Effect.map(entries.find(ref.source, ref.id), (stored) =>
          Option.isSome(stored) && stored.value.fileId !== null && stored.value.key === entry.key
            ? tokens.issue(ref, { ...entry, fileId: stored.value.fileId })
            : null,
        );

      const searchEntries = (query: string, preferred: ProjectId | null, includeHidden: boolean) =>
        query === ""
          ? Effect.map(projects.list, (all) => Arr.dedupeWith(all.flatMap(rootsOf), sameRef))
          : entrySearch.search(query, preferred, includeHidden);

      const relativePaths = (base: LinkBase | null) => {
        if (base === null) return Effect.succeed(NO_PATHS);
        if (base._tag === "File")
          return Effect.map(
            projects.driverFor(base.ref.source),
            (driver) => (ref: EntryRef) =>
              ref.source === base.ref.source ? driver.relative(driver.parent(base.ref.id), ref.id) : null,
          ).pipe(Effect.orElseSucceed(() => NO_PATHS));
        return Effect.gen(function* () {
          const project = yield* projects.get(base.id);
          const sources = new Set(project.mounts.map(({ root }) => root.source));
          const drivers = new Map(
            yield* Effect.forEach(sources, (source) =>
              Effect.map(projects.driverFor(source), (driver) => [source, driver] as const),
            ),
          );
          return (ref: EntryRef) => {
            const driver = drivers.get(ref.source);
            return driver ? projectPathOf(project, driver, ref) : null;
          };
        }).pipe(Effect.orElseSucceed(() => NO_PATHS));
      };

      return References.of({
        search: Effect.fn("References.search")(function* (query, preferred, includeHidden, relativeTo) {
          const text = query.trim();
          const [entries, found, relativePathTo] = yield* Effect.all(
            [
              searchEntries(text, preferred, includeHidden),
              chats.search(text, CHAT_LIMIT),
              relativePaths(relativeTo),
            ],
            { concurrency: "unbounded" },
          );
          return [
            ...entries.map((match): ReferenceMatch => ({
              _tag: "Entry",
              ...match,
              relativePath: relativePathTo(match.ref),
            })),
            ...found.map((chat): ReferenceMatch => ({ _tag: "Chat", id: chat.id, title: chat.title })),
          ];
        }),
        locate: Effect.fn("References.locate")(function* (requested) {
          const driver = yield* projects.driverFor(requested.source);
          const ref = { source: requested.source, id: yield* driver.canonicalize(requested.id) };
          const entry = yield* driver.stat(ref.id);
          const owner = ownerOf(yield* projects.list, driver, ref);
          return {
            name: entry.name,
            kind: entry.kind,
            project: owner?.project.id ?? null,
            directory: entry.kind === "directory" ? ref : { source: ref.source, id: driver.parent(ref.id) },
            token: owner && entry.kind === "file" ? yield* tokenOf(ref, entry) : null,
          };
        }),
        resolve: Effect.fn("References.resolve")(function* (base, path) {
          const resolved =
            base._tag === "Project"
              ? yield* projects.resolvePath(base.id, path)
              : yield* Effect.map(projects.driverFor(base.ref.source), (driver) => ({
                  source: base.ref.source,
                  id: driver.resolve(driver.parent(base.ref.id), path),
                }));
          const driver = yield* projects.driverFor(resolved.source);
          return { source: resolved.source, id: yield* driver.canonicalize(resolved.id) };
        }),
      });
    }),
  );
}
