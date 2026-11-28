import type { ColorQuery, EntryMatch, Project, ProjectId, ProjectNotFound } from "@starlight/contracts";
import { Array as Arr, Context, Effect, Layer, Option } from "effect";
import { type EntryQuery, EntryStore, FileTokens, type FoundEntry, type SourceDriver } from "./ports.ts";
import { ownerOf, Projects } from "./projects.ts";

const FOLDER_LIMIT = 8;
const FILE_LIMIT = 24;

export class EntrySearch extends Context.Service<
  EntrySearch,
  {
    readonly search: (
      query: string,
      preferred: ProjectId | null,
      includeHidden: boolean,
    ) => Effect.Effect<ReadonlyArray<EntryMatch>>;
    readonly searchProject: (
      project: ProjectId,
      query: string,
      limit: number,
    ) => Effect.Effect<ReadonlyArray<FoundEntry>, ProjectNotFound>;
    readonly searchColor: (
      color: ColorQuery,
      preferred: ProjectId | null,
      includeHidden: boolean,
    ) => Effect.Effect<ReadonlyArray<EntryMatch>>;
  }
>()("@starlight/core/EntrySearch") {
  static readonly layer = Layer.effect(EntrySearch)(
    Effect.gen(function* () {
      const store = yield* EntryStore;
      const projects = yield* Projects;
      const tokens = yield* FileTokens;

      const matchOf = (found: FoundEntry, driver: SourceDriver, candidates: ReadonlyArray<Project>) => {
        const ref = { source: found.source, id: found.id };
        const owner = ownerOf(candidates, driver, ref);
        if (!owner) return Option.none<EntryMatch>();
        const { project, mount } = owner;
        return Option.some<EntryMatch>({
          ref,
          location: {
            name: found.name,
            kind: found.kind,
            project: project.id,
            directory: found.kind === "directory" ? ref : { source: found.source, id: found.parent },
            token:
              found.kind === "file" && found.fileId
                ? tokens.issue(ref, { ...found, fileId: found.fileId })
                : null,
          },
          folders: [mount.name, ...driver.trail(mount.root.id, found.parent).map(({ name }) => name)],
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

      const find = (query: EntryQuery) => {
        const text = query.text.trim();
        return text === "" ? Effect.succeed([]) : store.search({ ...query, text });
      };

      return EntrySearch.of({
        search: Effect.fn("EntrySearch.search")(function* (query, preferred, includeHidden) {
          const [folders, files] = yield* Effect.all([
            find({ text: query, group: "folders", within: null, includeHidden, limit: FOLDER_LIMIT }),
            find({ text: query, group: "files", within: null, includeHidden, limit: FILE_LIMIT }),
          ]);
          return yield* matchesOf([...folders, ...files], preferred);
        }),
        searchProject: Effect.fn("EntrySearch.searchProject")(function* (projectId, query, limit) {
          const { mounts } = yield* projects.get(projectId);
          const within = mounts.map(({ root }) => root);
          return yield* find({ text: query, group: "all", within, includeHidden: false, limit });
        }),
        searchColor: Effect.fn("EntrySearch.searchColor")(function* (color, preferred, includeHidden) {
          return yield* matchesOf(yield* store.searchColor(color, includeHidden, FILE_LIMIT), preferred);
        }),
      });
    }),
  );
}
