import type {
  Condition,
  DirectoryError,
  EntryRef,
  LinkBase,
  LocatedEntry,
  PathNotFound,
  ProjectId,
  ProjectNotFound,
  ReferenceMatch,
  SourceError,
  SourceId,
  SourceUnavailable,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { toEntry } from "./entry.ts";
import { EntryIndex } from "./entry-index.ts";
import {
  ChatStore,
  EntryStore,
  FileTokens,
  sameIdentity,
  type SourceDriver,
  type SourceEntry,
} from "./ports.ts";
import { type LocatedDirectory, locationIn, ownerOf, Projects, trailAbove } from "./projects.ts";
import { relocateLinks } from "./relocate-links.ts";
import { EntrySearch } from "./search.ts";

const FOLDER_LIMIT = 8;
const FILE_LIMIT = 24;
const CHAT_LIMIT = 6;

const FOLDERS: Condition = { _tag: "Kind", kinds: ["folder"] };
const FILES: Condition = { _tag: "Not", condition: FOLDERS };

const NO_PATHS: (ref: EntryRef) => string | null = () => null;

export class References extends Context.Service<
  References,
  {
    readonly search: (
      query: string,
      preferred: ProjectId | null,
      includeHidden: boolean,
      relativeTo: LinkBase | null,
    ) => Effect.Effect<ReadonlyArray<ReferenceMatch>>;
    readonly locate: (ref: EntryRef) => Effect.Effect<LocatedEntry, SourceUnavailable | SourceError>;
    readonly resolve: (
      base: LinkBase,
      path: string,
    ) => Effect.Effect<EntryRef, ProjectNotFound | SourceUnavailable | SourceError | PathNotFound>;
    readonly relocate: (text: string, base: LinkBase, destination: LocatedDirectory) => Effect.Effect<string>;
    readonly rebase: (
      text: string,
      base: LinkBase,
      projectId: ProjectId,
    ) => Effect.Effect<string, DirectoryError>;
  }
>()("@starlight/core/References") {
  static readonly layer = Layer.effect(References)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const entrySearch = yield* EntrySearch;
      const chats = yield* ChatStore;
      const entries = yield* EntryStore;
      const index = yield* EntryIndex;
      const tokens = yield* FileTokens;

      const fileIdOf = (source: SourceId, found: SourceEntry) =>
        Effect.map(entries.find(source, found.id), (stored) =>
          Option.isSome(stored) && sameIdentity(stored.value, found) ? stored.value.fileId : null,
        );

      const follow = (driver: SourceDriver, { source, id }: EntryRef) =>
        driver.canonicalize(id).pipe(
          Effect.catchTag("SourceError", (error) =>
            error.reason === "NotFound"
              ? Effect.flatMap(
                  index.findMoved(driver, { source, id }),
                  Option.match({ onNone: () => Effect.fail(error), onSome: Effect.succeed }),
                )
              : Effect.fail(error),
          ),
          Effect.map((current): EntryRef => ({ source, id: current })),
        );

      const searchPlaces = (text: string, preferred: ProjectId | null, includeHidden: boolean) =>
        text === ""
          ? Effect.map(projects.list, (all) =>
              all.map(({ name, folder }) => ({ _tag: "ProjectFolder" as const, folder, projectName: name })),
            )
          : Effect.map(
              Effect.all([
                entrySearch.search({ text, where: FOLDERS, includeHidden, limit: FOLDER_LIMIT }, preferred),
                entrySearch.search({ text, where: FILES, includeHidden, limit: FILE_LIMIT }, preferred),
              ]),
              (groups) => groups.flat().map((match) => ({ _tag: "Entry" as const, ...match })),
            );

      const relativePaths = (base: LinkBase | null) => {
        if (base === null) return Effect.succeed(NO_PATHS);
        if (base._tag === "File")
          return Effect.map(
            projects.driverFor(base.ref.source),
            (driver) => (ref: EntryRef) =>
              ref.source === base.ref.source ? driver.relative(driver.parent(base.ref.id), ref.id) : null,
          ).pipe(Effect.orElseSucceed(() => NO_PATHS));
        return projects.pathsIn(base.id).pipe(Effect.orElseSucceed(() => NO_PATHS));
      };

      const resolve = Effect.fn("References.resolve")(function* (base: LinkBase, path: string) {
        const resolved =
          base._tag === "Project"
            ? yield* projects.resolvePath(base.id, path)
            : yield* Effect.map(projects.driverFor(base.ref.source), (driver) => ({
                source: base.ref.source,
                id: driver.resolve(driver.parent(base.ref.id), path),
              }));
        return yield* follow(yield* projects.driverFor(resolved.source), resolved);
      });

      const relocate = (text: string, base: LinkBase, destination: LocatedDirectory) =>
        relocateLinks(text, destination, (target) =>
          target._tag === "Path" ? Effect.option(resolve(base, target.path)) : Effect.succeedNone,
        );

      return References.of({
        search: Effect.fn("References.search")(function* (query, preferred, includeHidden, relativeTo) {
          const text = query.trim();
          const [places, found, relativePathTo] = yield* Effect.all(
            [
              searchPlaces(text, preferred, includeHidden),
              chats.search(text, CHAT_LIMIT),
              relativePaths(relativeTo),
            ],
            { concurrency: "unbounded" },
          );
          return [
            ...places.map((place): ReferenceMatch => ({
              ...place,
              relativePath: relativePathTo(
                place._tag === "ProjectFolder" ? place.folder.ref : place.entry.ref,
              ),
            })),
            ...found.map((chat): ReferenceMatch => ({ _tag: "Chat", id: chat.id, title: chat.title })),
          ];
        }),
        locate: Effect.fn("References.locate")(function* (requested) {
          const driver = yield* projects.driverFor(requested.source);
          const ref = yield* follow(driver, requested);
          const found = yield* driver.stat(ref.id);
          const copy = ownerOf(yield* projects.copies, driver, ref);
          const owner = copy ?? ownerOf(yield* projects.list, driver, ref);
          const fileId = owner && found.kind === "file" ? yield* fileIdOf(ref.source, found) : null;
          const entry = toEntry(ref.source, found, fileId);
          return {
            entry,
            location: owner ? locationIn(owner, driver, entry) : null,
            browsable: owner !== undefined && copy === undefined,
            token: fileId ? tokens.issue(ref, { ...found, fileId }) : null,
            trail: owner ? trailAbove(owner, driver, ref) : [],
          };
        }),
        resolve,
        relocate,
        rebase: Effect.fn("References.rebase")(function* (text, base, projectId) {
          const { folder } = yield* projects.get(projectId);
          return yield* relocate(text, base, yield* projects.locateDirectory(projectId, folder.ref));
        }),
      });
    }),
  );
}
