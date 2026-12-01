import {
  type CandidateRepository,
  entryName,
  type EntryRef,
  type ProjectCandidate,
  type ProjectFolderError,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { PullRequestHost } from "./ports.ts";
import { Projects } from "./projects.ts";
import { Repositories } from "./repositories.ts";

export class ProjectCandidates extends Context.Service<
  ProjectCandidates,
  { readonly inspect: (folder: EntryRef) => Effect.Effect<ProjectCandidate, ProjectFolderError> }
>()("@starlight/core/ProjectCandidates") {
  static readonly layer = Layer.effect(ProjectCandidates)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const repositories = yield* Repositories;
      const host = yield* PullRequestHost;

      const repositoryOf = Effect.fnUntraced(function* (
        folder: EntryRef,
      ): Effect.fn.Return<CandidateRepository | null> {
        const opened = yield* repositories.openEnclosing(folder);
        if (Option.isNone(opened)) return null;
        const { driver, repository, allowed } = opened.value;
        const { head, remoteUrl } = yield* Effect.all(
          {
            head: driver.head(repository),
            remoteUrl: Effect.option(driver.remoteUrl(repository, allowed)),
          },
          { concurrency: "unbounded" },
        );
        const hostedName = Option.map(remoteUrl, host.repositoryName);
        return {
          name: Option.getOrNull(hostedName) ?? entryName({ source: folder.source, id: repository.root }),
          onGitHub: Option.getOrNull(Option.map(hostedName, (name) => name !== null)),
          partial: repository.root !== folder.id,
          head,
        };
      });

      return ProjectCandidates.of({
        inspect: Effect.fn("ProjectCandidates.inspect")(function* (requested) {
          const { folder, project } = yield* projects.inspectFolder(requested);
          return { folder, project, repository: yield* repositoryOf(folder.ref) };
        }),
      });
    }),
  );
}
