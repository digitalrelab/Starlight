import { type EntryRef, linkTargetOf, type ProjectId, type RepositoryHead } from "@starlight/contracts";
import { Array as Arr, Effect, Result, Schema } from "effect";
import { type AgentChat, linkTo, plain, text, tool, ToolFailed } from "./agent-tool.ts";
import { Projects } from "./projects.ts";
import { type OpenedRepository, Repositories } from "./repositories.ts";

const CHANGE_LIMIT = 200;
const DIFF_LIMIT = 60_000;
const LOG_LIMIT = 100;
const DEFAULT_LOG_LIMIT = 20;

const NO_REPOSITORY =
  "This chat isn't working in a Git repository. The user can choose one below the message box.";

const Commit = Schema.String.check(Schema.isPattern(/^[0-9a-f]{4,64}$/));

const LogLimit = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(LOG_LIMIT));

const Link = Schema.optionalKey(
  Schema.String.annotate({
    description:
      "A link to a file or folder in one of the chat's repositories, even a deleted one. Leave it out for the whole repository if the chat is working in only one.",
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

const titled = (action: string, link: string | undefined, whole: string) => {
  const name = nameIn(link);
  return Effect.succeed(`${action} ${name === undefined ? whole : `“${plain(name)}”`}`);
};

export const makeGitTools = Effect.gen(function* () {
  const projects = yield* Projects;
  const repositories = yield* Repositories;

  const openAll = ({ projectId, repositories: chosen }: AgentChat) =>
    Effect.flatMap(chosen, (list) =>
      list.length === 0
        ? Effect.fail(new ToolFailed({ message: NO_REPOSITORY }))
        : Effect.forEach(list, (repository) => Effect.result(repositories.open(projectId, repository))),
    );

  const refOf = (projectId: ProjectId, link: string) => {
    const target = linkTargetOf(link);
    switch (target?._tag) {
      case "Entry":
        return Effect.succeed(target.ref);
      case "Path":
        return projects.resolvePath(projectId, target.path);
      default:
        return Effect.fail(new ToolFailed({ message: `Not a link to a file or folder: ${link}` }));
    }
  };

  const find = Effect.fnUntraced(function* (chat: AgentChat, link: string | undefined) {
    const [opened, failures] = Arr.partition(yield* openAll(chat), (result) => result);
    const [only] = opened;
    if (!only) return yield* new ToolFailed({ message: failures.map(({ message }) => message).join("\n") });
    if (link === undefined) {
      if (opened.length === 1) return { repository: only, ref: only.folder };
      return yield* new ToolFailed({
        message: "This chat is working in several repositories. Pass a link to choose one.",
      });
    }
    const ref: EntryRef = yield* refOf(chat.projectId, link);
    const repository = opened
      .filter((candidate) => candidate.contains(ref))
      .reduce<OpenedRepository | undefined>(
        (closest, candidate) => (closest?.contains(candidate.folder) === false ? closest : candidate),
        undefined,
      );
    if (!repository)
      return yield* new ToolFailed({ message: "That isn't in a repository this chat is working in." });
    return { repository, ref };
  });

  return [
    tool(
      "git_status",
      "See the Git repositories this chat is working in, with each one's branch and uncommitted changes.",
      Schema.Struct({}),
      () => Effect.succeed("Checked what changed in Git"),
      (chat) =>
        Effect.gen(function* () {
          const pathOf = yield* projects.pathsIn(chat.projectId);
          const reports = yield* Effect.forEach(yield* openAll(chat), (result) =>
            Effect.gen(function* () {
              if (Result.isFailure(result)) return result.failure.message;
              const { name, folder, refOf, head, changes } = result.success;
              const title = `${linkTo(name, pathOf(folder) ?? name)}${headText(yield* head)}`;
              const { total, changes: listed } = yield* changes(CHANGE_LIMIT);
              if (total === 0) return `${title}: no uncommitted changes.`;
              const lines = listed.map(({ path, type }) => {
                const linked = pathOf(refOf(path));
                return `- ${type}: ${linked === null ? path : linkTo(path, linked)}`;
              });
              const more = total - listed.length;
              return [`${title}:`, ...lines, ...(more > 0 ? [`…and ${more} more.`] : [])].join("\n");
            }).pipe(Effect.catch(({ message }) => Effect.succeed(message))),
          );
          return text(reports.join("\n\n"));
        }),
    ),
    tool(
      "git_diff",
      "See what changed in a Git repository, file or folder: the uncommitted changes, or what one commit changed. Uncommitted files that Git doesn't track yet aren't included, so read those with read_file.",
      Schema.Struct({
        link: Link,
        commit: Schema.optionalKey(
          Commit.annotate({
            description: "A commit's ID from git_log. Leave it out to see the uncommitted changes.",
          }),
        ),
      }),
      (_chat, { link, commit }) =>
        titled(
          commit === undefined ? "Read the changes in" : `Read commit ${commit} in`,
          link,
          "the repository",
        ),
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
      (_chat, { link }) => titled("Read the history of", link, "the repository"),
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
