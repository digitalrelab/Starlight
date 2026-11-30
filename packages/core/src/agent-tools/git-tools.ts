import { linkTargetOf, type RepositoryHead } from "@starlight/contracts";
import { Effect, Result, Schema } from "effect";
import { Projects } from "#projects.ts";
import { type ReadableRepository, Repositories } from "#repositories.ts";
import { type AgentChat, linkTo, phrase, plain, refOfLink, text, tool, ToolFailed } from "./tool.ts";

const CHANGE_LIMIT = 200;
const STATUS_CONCURRENCY = 8;
const DIFF_LIMIT = 60_000;
const LOG_LIMIT = 100;
const DEFAULT_LOG_LIMIT = 20;

const NO_REPOSITORIES = "Starlight didn't find any Git repositories in this project.";

const CommitId = Schema.String.check(Schema.isPattern(/^[0-9a-f]{4,64}$/));

const LogLimit = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(LOG_LIMIT));

const Link = Schema.optionalKey(
  Schema.String.annotate({
    description:
      "A link to a file or folder in one of the project's repositories, even a deleted one. Leave it out for the whole repository if the project has only one.",
  }),
);

const headText = (head: RepositoryHead | null) => {
  if (head === null) return "";
  return head._tag === "Branch" ? `, on branch ${head.name}` : `, at commit ${head.id}`;
};

export const makeGitTools = Effect.gen(function* () {
  const projects = yield* Projects;
  const repositories = yield* Repositories;

  const nameIn = Effect.fnUntraced(
    function* (link: string | undefined) {
      const target = link === undefined ? undefined : linkTargetOf(link);
      if (target?._tag === "Path") return target.path.split("/").findLast((segment) => segment !== "");
      if (target?._tag !== "Entry") return undefined;
      const driver = yield* projects.driverFor(target.ref.source);
      return driver.names(target.ref.id).at(-1);
    },
    Effect.orElseSucceed(() => undefined),
  );

  const readTitle = (what: string, link: string | undefined) =>
    Effect.map(nameIn(link), (name) =>
      phrase("Read", `${what} ${name === undefined ? "the repository" : `“${plain(name)}”`}`),
    );

  const containing = Effect.fnUntraced(function* (
    { workingProjectId }: AgentChat,
    all: ReadonlyArray<ReadableRepository>,
    link: string,
  ) {
    const ref = yield* refOfLink(link, (path) => projects.resolvePath(workingProjectId, path));
    const repository = all
      .filter((candidate) => candidate.contains(ref))
      .reduce<ReadableRepository | undefined>(
        (closest, candidate) => (closest?.contains(candidate.folder) === false ? closest : candidate),
        undefined,
      );
    if (!repository)
      return yield* new ToolFailed({ message: "That isn't in one of the project's Git repositories." });
    return { repository, ref };
  });

  const find = Effect.fnUntraced(function* (chat: AgentChat, link: string | undefined) {
    const all = yield* repositories.list(chat.workingProjectId);
    const [only, ...others] = all;
    if (!only) return yield* new ToolFailed({ message: NO_REPOSITORIES });
    if (link !== undefined) return yield* containing(chat, all, link);
    if (others.length > 0)
      return yield* new ToolFailed({
        message: "This project has several repositories. Pass a link to choose one.",
      });
    return { repository: only, ref: only.folder };
  });

  return [
    tool(
      "git_status",
      "See the project's Git repositories, with each one's full path, branch and uncommitted changes.",
      Schema.Struct({
        link: Schema.optionalKey(
          Schema.String.annotate({
            description:
              "A link to a repository, or to a file or folder in one, to check only that repository. Leave it out to check them all.",
          }),
        ),
      }),
      () => Effect.succeed(phrase("Check", "what changed in Git")),
      (chat, { link }) =>
        Effect.gen(function* () {
          const pathOf = yield* projects.pathsIn(chat.workingProjectId);
          const all = yield* repositories.list(chat.workingProjectId);
          if (all.length === 0) return text(NO_REPOSITORIES);
          const checked = yield* Effect.forEach(
            link === undefined ? all : [(yield* containing(chat, all, link)).repository],
            ({ name, folder, refOf, head, changes }) =>
              Effect.gen(function* () {
                const place = `${linkTo(name, pathOf(folder) ?? name)} at ${JSON.stringify(folder.id)}`;
                return {
                  title: `${place}${headText(yield* head)}`,
                  refOf,
                  found: yield* Effect.result(changes(CHANGE_LIMIT)),
                };
              }),
            { concurrency: STATUS_CONCURRENCY },
          );
          const changed = checked.filter(({ found }) => Result.isSuccess(found) && found.success.total > 0);
          const limit = Math.max(1, Math.floor(CHANGE_LIMIT / changed.length));
          const reports = checked.map(({ title, refOf, found }) => {
            if (Result.isFailure(found)) return `${title}: ${found.failure.message}`;
            const { total, changes } = found.success;
            if (total === 0) return `${title}: no uncommitted changes.`;
            const lines = changes.slice(0, limit).map(({ path, type }) => {
              const linked = pathOf(refOf(path));
              return `- ${type}: ${linked === null ? path : linkTo(path, linked)}`;
            });
            const more = total - lines.length;
            return [`${title}:`, ...lines, ...(more > 0 ? [`…and ${more} more.`] : [])].join("\n");
          });
          return text(reports.join("\n\n"));
        }),
    ),
    tool(
      "git_diff",
      "See what changed in a Git repository, file or folder: the uncommitted changes, or what one commit changed. Uncommitted files that Git doesn't track yet aren't included, so read those with read_file.",
      Schema.Struct({
        link: Link,
        commit: Schema.optionalKey(
          CommitId.annotate({
            description: "A commit's ID from git_log. Leave it out to see the uncommitted changes.",
          }),
        ),
      }),
      (_chat, { link, commit }) =>
        readTitle(commit === undefined ? "the changes in" : `commit ${commit} in`, link),
      (chat, { link, commit = null }) =>
        Effect.gen(function* () {
          const { repository, ref } = yield* find(chat, link);
          const diff = yield* repository.diff(ref, commit);
          if (diff === "") return text("No changes.");
          return text(
            diff.length > DIFF_LIMIT
              ? `${diff.slice(0, DIFF_LIMIT)}\n\n[Only the first ${DIFF_LIMIT} characters are shown. Pass a link to a file or a smaller folder to see the rest.]`
              : diff,
          );
        }),
    ),
    tool(
      "git_log",
      "See the latest commits on the current branch of a Git repository, or only those that changed a file or folder. Newest first.",
      Schema.Struct({
        link: Link,
        limit: Schema.optionalKey(
          LogLimit.annotate({ description: `How many commits to show, ${LOG_LIMIT} at most.` }),
        ),
      }),
      (_chat, { link }) => readTitle("the history of", link),
      (chat, { link, limit = DEFAULT_LOG_LIMIT }) =>
        Effect.gen(function* () {
          const { repository, ref } = yield* find(chat, link);
          const commits = yield* repository.log(ref, limit);
          if (commits.length === 0) return text("No commits.");
          return text(
            commits
              .map(({ id, date, author, subject }) => `- ${id} ${date} ${author}: ${subject}`)
              .join("\n"),
          );
        }),
    ),
  ];
});
