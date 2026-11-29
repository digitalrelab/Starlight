import { linkTargetOf, type ProjectRepository, type RepositoryHead } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { Projects } from "#projects.ts";
import { Repositories } from "#repositories.ts";
import { type AgentChat, linkTo, plain, refOfLink, text, tool, ToolFailed } from "./tool.ts";

const CHANGE_LIMIT = 200;
const STATUS_CONCURRENCY = 8;
const DIFF_LIMIT = 60_000;
const LOG_LIMIT = 100;
const DEFAULT_LOG_LIMIT = 20;

export const GIT_INSTRUCTIONS =
  "The project can have several Git repositories, each with its own history and branches. Call git_status to see them and what changed in each one, git_diff to see the changes, and git_log to see the history. Work out which ones the user means. If it isn't clear, ask before you change anything.";

export const GIT_COMMAND_INSTRUCTIONS =
  "Before you run Git commands, call git_status for the repositories' full paths. Run Git commands inside the repository you change, and commit each one separately.";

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

const nameIn = (link: string | undefined) => {
  const target = link === undefined ? undefined : linkTargetOf(link);
  const path = target?._tag === "Path" ? target.path : target?._tag === "Entry" ? target.ref.id : "";
  return path.split("/").findLast((segment) => segment !== "");
};

const titled = (action: string, link: string | undefined) => {
  const name = nameIn(link);
  return Effect.succeed(`${action} ${name === undefined ? "the repository" : `“${plain(name)}”`}`);
};

export const makeGitTools = Effect.gen(function* () {
  const projects = yield* Projects;
  const repositories = yield* Repositories;

  const containing = Effect.fnUntraced(function* (
    { projectId }: AgentChat,
    all: ReadonlyArray<ProjectRepository>,
    link: string,
  ) {
    const ref = yield* refOfLink(link, (path) => projects.resolvePath(projectId, path));
    const driver = yield* projects.driverFor(ref.source);
    const repository = all
      .filter(({ folder }) => folder.source === ref.source && driver.contains(folder.id, ref.id))
      .reduce<ProjectRepository | undefined>(
        (closest, candidate) =>
          closest && !driver.contains(closest.folder.id, candidate.folder.id) ? closest : candidate,
        undefined,
      );
    if (!repository)
      return yield* new ToolFailed({ message: "That isn't in one of the project's Git repositories." });
    return { repository, ref };
  });

  const find = Effect.fnUntraced(function* (chat: AgentChat, link: string | undefined) {
    const all = yield* repositories.list(chat.projectId);
    const [only, ...others] = all;
    if (!only) return yield* new ToolFailed({ message: NO_REPOSITORIES });
    if (link === undefined && others.length > 0)
      return yield* new ToolFailed({
        message: "This project has several repositories. Pass a link to choose one.",
      });
    const { repository, ref } =
      link === undefined ? { repository: only, ref: only.folder } : yield* containing(chat, all, link);
    return { repository: yield* repositories.open(chat.projectId, repository), ref };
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
      () => Effect.succeed("Checked what changed in Git"),
      (chat, { link }) =>
        Effect.gen(function* () {
          const pathOf = yield* projects.pathsIn(chat.projectId);
          const all = yield* repositories.list(chat.projectId);
          if (all.length === 0) return text(NO_REPOSITORIES);
          const check = (repository: ProjectRepository) => {
            const { name, folder } = repository;
            const place = `${linkTo(name, pathOf(folder) ?? name)} at ${JSON.stringify(folder.id)}`;
            const failed =
              (title: string) =>
              ({ message }: { readonly message: string }) => ({
                title,
                summary: message,
                total: 0,
                lines: [],
              });
            return Effect.gen(function* () {
              const { head, changes, refOf } = yield* repositories.open(chat.projectId, repository);
              const title = `${place}${headText(yield* head)}`;
              return yield* Effect.match(changes(CHANGE_LIMIT), {
                onFailure: failed(title),
                onSuccess: ({ total, changes: listed }) => ({
                  title,
                  summary: "no uncommitted changes.",
                  total,
                  lines: listed.map(({ path, type }) => {
                    const linked = pathOf(refOf(path));
                    return `- ${type}: ${linked === null ? path : linkTo(path, linked)}`;
                  }),
                }),
              });
            }).pipe(Effect.catch((error) => Effect.succeed(failed(place)(error))));
          };
          const checked = yield* Effect.forEach(
            link === undefined ? all : [(yield* containing(chat, all, link)).repository],
            check,
            { concurrency: STATUS_CONCURRENCY },
          );
          const changed = checked.filter(({ total }) => total > 0);
          const limit = Math.max(1, Math.floor(CHANGE_LIMIT / changed.length));
          const reports = checked.map(({ title, summary, total, lines }) => {
            if (total === 0) return `${title}: ${summary}`;
            const listed = lines.slice(0, limit);
            const more = total - listed.length;
            return [`${title}:`, ...listed, ...(more > 0 ? [`…and ${more} more.`] : [])].join("\n");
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
        titled(commit === undefined ? "Read the changes in" : `Read commit ${commit} in`, link),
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
      (_chat, { link }) => titled("Read the history of", link),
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
