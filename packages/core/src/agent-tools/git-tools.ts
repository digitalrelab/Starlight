import {
  type ChatRepository,
  chatRepositoryKey,
  entryName,
  type EntryRef,
  linkTargetOf,
  type RepositoryHead,
} from "@starlight/contracts";
import { Array as Arr, Effect, Result, Schema } from "effect";
import { Projects } from "#projects.ts";
import { type OpenedRepository, Repositories } from "#repositories.ts";
import { type AgentChat, linkTo, plain, refOfLink, text, tool, ToolFailed } from "./tool.ts";

const CHANGE_LIMIT = 200;
const DIFF_LIMIT = 60_000;
const LOG_LIMIT = 100;
const DEFAULT_LOG_LIMIT = 20;

export const GIT_INSTRUCTIONS =
  "The project can have several Git repositories, each with its own history and branches. The user can choose which ones this chat is working in, and can change them at any time. Call git_status to see the project's repositories and what changed in the chosen ones. git_diff and git_log only read the chosen ones.";

export const GIT_COMMAND_INSTRUCTIONS =
  "Before you run Git commands, call git_status for the repositories' full paths. Run Git commands inside the repository you change, and commit each one separately. You can do this even if the user hasn't chosen a repository.";

const NONE_CHOSEN =
  "The user hasn't chosen a repository for this tool to read. Call git_status to see the project's repositories.";

const NO_REPOSITORIES = "Starlight didn't find any Git repositories in this project.";

const CommitId = Schema.String.check(Schema.isPattern(/^[0-9a-f]{4,64}$/));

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

const titled = (action: string, link: string | undefined) => {
  const name = nameIn(link);
  return Effect.succeed(`${action} ${name === undefined ? "the repository" : `“${plain(name)}”`}`);
};

export const makeGitTools = Effect.gen(function* () {
  const projects = yield* Projects;
  const repositories = yield* Repositories;

  const openAll = ({ projectId }: AgentChat, chosen: ReadonlyArray<ChatRepository>) =>
    Effect.forEach(chosen, (repository) =>
      repositories.open(projectId, repository).pipe(
        Effect.mapError(
          ({ message }) => new ToolFailed({ message: `${entryName(repository.folder)}: ${message}` }),
        ),
        Effect.result,
      ),
    );

  const find = Effect.fnUntraced(function* (chat: AgentChat, link: string | undefined) {
    const results = yield* openAll(chat, yield* chat.repositories);
    if (results.length === 0) return yield* new ToolFailed({ message: NONE_CHOSEN });
    if (link === undefined) {
      const [only, ...others] = results;
      if (!only || others.length > 0)
        return yield* new ToolFailed({
          message: "This chat is working in several repositories. Pass a link to choose one.",
        });
      const repository = yield* Effect.fromResult(only);
      return { repository, ref: repository.folder };
    }
    const [opened, failures] = Arr.partition(results, (result) => result);
    const ref = yield* refOfLink(link, (path) => projects.resolvePath(chat.projectId, path));
    const repository = opened
      .filter((candidate) => candidate.contains(ref))
      .reduce<OpenedRepository | undefined>(
        (closest, candidate) => (closest?.contains(candidate.folder) === false ? closest : candidate),
        undefined,
      );
    if (!repository)
      return yield* new ToolFailed({
        message: [
          "That isn't in a repository this chat can read.",
          ...failures.map(({ message }) => message),
        ].join("\n"),
      });
    return { repository, ref };
  });

  return [
    tool(
      "git_status",
      "See the project's Git repositories and their full paths, with the branch and uncommitted changes of each one this chat is working in.",
      Schema.Struct({}),
      () => Effect.succeed("Checked what changed in Git"),
      (chat) =>
        Effect.gen(function* () {
          const pathOf = yield* projects.pathsIn(chat.projectId);
          const located = (name: string, folder: EntryRef) =>
            `${linkTo(name, pathOf(folder) ?? name)} at ${JSON.stringify(folder.id)}`;
          const report = Effect.fnUntraced(function* (repository: OpenedRepository) {
            const { name, folder, refOf, head, changes } = repository;
            const title = `${located(name, folder)}${headText(yield* head)}`;
            return yield* changes(CHANGE_LIMIT).pipe(
              Effect.map(({ total, changes: listed }) => {
                if (total === 0) return `${title}: no uncommitted changes.`;
                const lines = listed.map(({ path, type }) => {
                  const linked = pathOf(refOf(path));
                  return `- ${type}: ${linked === null ? path : linkTo(path, linked)}`;
                });
                const more = total - listed.length;
                return [`${title}:`, ...lines, ...(more > 0 ? [`…and ${more} more.`] : [])].join("\n");
              }),
              Effect.catch(({ message }) => Effect.succeed(`${title}: ${message}`)),
            );
          });
          const chosen = yield* chat.repositories;
          const reports = yield* Effect.forEach(
            yield* openAll(chat, chosen),
            Result.match({ onFailure: ({ message }) => Effect.succeed(message), onSuccess: report }),
            { concurrency: "unbounded" },
          );
          const chosenKeys = new Set(chosen.map(chatRepositoryKey));
          const unchosen = (yield* repositories.options(chat.projectId))
            .filter((option) => !chosenKeys.has(chatRepositoryKey(option)))
            .map(({ name, folder }) => `- ${located(name, folder)}`);
          if (unchosen.length > 0)
            reports.push(["Repositories the user hasn't chosen for this chat:", ...unchosen].join("\n"));
          return text(reports.join("\n\n") || NO_REPOSITORIES);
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
