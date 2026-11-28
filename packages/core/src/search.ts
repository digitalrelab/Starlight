import {
  type Entry,
  type EntryMatch,
  type EntryRef,
  mountNameOf,
  type Project,
  type ProjectId,
  type ProjectNotFound,
  type SearchQuery,
} from "@starlight/contracts";
import { Array as Arr, Context, Effect, Layer, Option } from "effect";
import { toEntry } from "./entry.ts";
import { EntryStore, FileTokens, type FoundEntry, type SourceDriver } from "./ports.ts";
import { locationIn, ownerOf, Projects } from "./projects.ts";

const entryOf = (found: FoundEntry) => toEntry(found.source, found, found.fileId);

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
  }
>()("@starlight/core/EntrySearch") {
  static readonly layer = Layer.effect(EntrySearch)(
    Effect.gen(function* () {
      const store = yield* EntryStore;
      const projects = yield* Projects;
      const tokens = yield* FileTokens;

      const matchOf = (found: FoundEntry, driver: SourceDriver, candidates: ReadonlyArray<Project>) => {
        const entry = entryOf(found);
        const owner = ownerOf(candidates, driver, entry.ref);
        if (!owner) return Option.none<EntryMatch>();
        const { project, mount } = owner;
        const trail = driver.trail(mount.root.id, found.id);
        return Option.some<EntryMatch>({
          entry,
          location: locationIn(project, driver, entry),
          token: entry.fileId ? tokens.issue(entry.ref, { ...found, fileId: entry.fileId }) : null,
          folders:
            trail.length === 0
              ? [project.name]
              : [mountNameOf(project, mount), ...trail.slice(0, -1).map(({ name }) => name)],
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

      const find = (query: SearchQuery, within: ReadonlyArray<EntryRef> | null) => {
        const text = query.text.trim();
        return text === "" && query.where === null
          ? Effect.succeed([])
          : store.search({ ...query, text, within });
      };

      return EntrySearch.of({
        search: Effect.fn("EntrySearch.search")(function* (query, preferred) {
          return yield* matchesOf(yield* find(query, null), preferred);
        }),
        searchProject: Effect.fn("EntrySearch.searchProject")(function* (projectId, query) {
          const { mounts } = yield* projects.get(projectId);
          const within = mounts.map(({ root }) => root);
          return (yield* find(query, within)).map(entryOf);
        }),
      });
    }),
  );
}
