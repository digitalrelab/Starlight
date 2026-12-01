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
        const gitHubName = yield* driver.remoteUrl(repository, allowed).pipe(
          Effect.map(host.repositoryName),
          Effect.orElseSucceed(() => undefined),
        );
        return {
          name: gitHubName ?? entryName({ ...folder, id: repository.root }),
          onGitHub: gitHubName === undefined ? null : gitHubName !== null,
          partial: repository.root !== folder.id,
          head: yield* driver.head(repository),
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
