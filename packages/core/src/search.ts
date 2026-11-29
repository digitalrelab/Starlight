import {
  type Condition,
  type DirectoryError,
  type Entry,
  type EntryGroup,
  type EntryMatch,
  type EntryRef,
  type FilteredPage,
  type FilterQuery,
  type FilterScope,
  type Project,
  type ProjectId,
  type ProjectNotFound,
  type PagePosition,
  type PropertyKey,
  type PropertyValue,
  type SearchQuery,
  type ValueQuery,
} from "@starlight/contracts";
import { Array as Arr, Context, Effect, Layer, Option } from "effect";
import { toEntry } from "./entry.ts";
import { MediaLibrary } from "./media.ts";
import { EntryStore, FileTokens, type FoundEntry, type SourceDriver } from "./ports.ts";
import { locationIn, ownerOf, Projects, trailAbove } from "./projects.ts";

const entryOf = (found: FoundEntry) => toEntry(found.source, found, found.fileId);

const excluding = (where: Condition | null, folders: ReadonlyArray<EntryRef>): Condition | null => {
  if (!Arr.isReadonlyArrayNonEmpty(folders)) return where;
  const outside: Condition = { _tag: "Not", condition: { _tag: "Folder", folders } };
  return where ? { _tag: "And", conditions: [where, outside] } : outside;
};

export class EntrySearch extends Context.Service<
  EntrySearch,
  {
    readonly search: (
      query: SearchQuery,
      preferred: ProjectId | null,
    ) => Effect.Effect<ReadonlyArray<EntryMatch>>;
    readonly searchProject: (
      project: ProjectId,
      query: SearchQuery,
    ) => Effect.Effect<ReadonlyArray<Entry>, ProjectNotFound>;
    readonly filter: (
      project: ProjectId,
      directory: EntryRef | null,
      query: FilterQuery,
    ) => Effect.Effect<FilteredPage, DirectoryError>;
    readonly presentProperties: (
      project: ProjectId,
      directory: EntryRef | null,
      scope: FilterScope,
    ) => Effect.Effect<ReadonlyArray<PropertyKey>, DirectoryError>;
    readonly propertyValues: (
      project: ProjectId,
      directory: EntryRef | null,
      query: ValueQuery,
    ) => Effect.Effect<ReadonlyArray<PropertyValue>, DirectoryError>;
  }
>()("@starlight/core/EntrySearch") {
  static readonly layer = Layer.effect(EntrySearch)(
    Effect.gen(function* () {
      const store = yield* EntryStore;
      const projects = yield* Projects;
      const tokens = yield* FileTokens;
      const library = yield* MediaLibrary;

      const matchOf = (found: FoundEntry, driver: SourceDriver, candidates: ReadonlyArray<Project>) => {
        const entry = entryOf(found);
        const owner = ownerOf(candidates, driver, entry.ref);
        if (!owner) return Option.none<EntryMatch>();
        const { project } = owner;
        const trail = trailAbove(owner, driver, entry.ref);
        return Option.some<EntryMatch>({
          entry,
          location: locationIn(project, driver, entry),
          browsable: true,
          token: entry.fileId ? tokens.issue(entry.ref, { ...found, fileId: entry.fileId }) : null,
          trail,
          folders: trail.length === 0 ? [project.name] : trail.map(({ name }) => name),
        });
      };

      const matchesOf = Effect.fnUntraced(function* (
        found: ReadonlyArray<FoundEntry>,
        preferred: ProjectId | null,
      ) {
        const candidates = (yield* projects.list).toSorted(
          (a, b) => Number(b.id === preferred) - Number(a.id === preferred),
        );
        const matches = yield* Effect.forEach(found, (entry) =>
          projects.driverFor(entry.source).pipe(
            Effect.map((driver) => matchOf(entry, driver, candidates)),
            Effect.orElseSucceed(() => Option.none<EntryMatch>()),
          ),
        );
        return Arr.getSomes(matches);
      });

      const find = (
        query: SearchQuery,
        within: ReadonlyArray<EntryRef> | null,
        outside: ReadonlyArray<EntryRef> = [],
      ) => {
        const text = query.text.trim();
        if (text === "" && query.where === null) return Effect.succeed([]);
        return store.search({ ...query, text, within, where: excluding(query.where, outside) });
      };

      const rootsOf = (projectId: ProjectId) =>
        Effect.map(projects.get(projectId), ({ mounts }) => mounts.map(({ root }) => root));

      const scopeOf = (projectId: ProjectId, requested: EntryRef | null) =>
        requested === null
          ? rootsOf(projectId)
          : Effect.map(projects.locateDirectory(projectId, requested), ({ directory }) => [directory]);

      return EntrySearch.of({
        search: Effect.fn("EntrySearch.search")(function* (query, preferred) {
          const copies = (yield* projects.copies).flatMap(({ mounts }) => mounts.map(({ root }) => root));
          return yield* matchesOf(yield* find(query, null, copies), preferred);
        }),
        searchProject: Effect.fn("EntrySearch.searchProject")(function* (projectId, query) {
          return (yield* find(query, yield* rootsOf(projectId))).map(entryOf);
        }),
        filter: Effect.fn("EntrySearch.filter")(function* (projectId, directory, { cursor, ...query }) {
          const within = yield* scopeOf(projectId, directory);
          const list = (group: EntryGroup, after: PagePosition | null) =>
            store.list({ ...query, within, group, after });
          const { group, after } = cursor ?? { group: "folders", after: null };
          const page = yield* list(group, after);
          const files = group === "folders" && !page.next ? yield* list("files", null) : null;
          const { next } = files ?? page;
          const found = [...page.entries, ...(files?.entries ?? [])];
          return {
            matches: yield* matchesOf(found, projectId),
            media: yield* library.known(found),
            next: next && { group: files ? "files" : group, after: next },
          };
        }),
        presentProperties: Effect.fn("EntrySearch.presentProperties")(
          function* (projectId, directory, scope) {
            const within = yield* scopeOf(projectId, directory);
            return yield* store.presentProperties({ ...scope, within });
          },
        ),
        propertyValues: Effect.fn("EntrySearch.propertyValues")(function* (projectId, directory, query) {
          const within = yield* scopeOf(projectId, directory);
          return yield* store.propertyValues({ ...query, text: query.text.trim(), within });
        }),
      });
    }),
  );
}
