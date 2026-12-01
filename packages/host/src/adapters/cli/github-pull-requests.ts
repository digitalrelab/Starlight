import {
  MergeFailed,
  MergeMethod,
  type MergeRoute,
  ObjectId,
  type PullRequest,
  PullRequestDetails,
  PullRequestDetailsUnavailable,
  PullRequestsUnavailable,
} from "@starlight/contracts";
import { PullRequestHost } from "@starlight/core";
import { Array as Arr, Cache, Clock, Duration, Effect, Exit, Layer, Option, Schema } from "effect";
import { COMMAND_TIMEOUT_MS, completeOutput, output } from "#adapters/command.ts";
import { requireExecutable } from "#adapters/executable.ts";
import { findExecutable, HOST, needsSignIn } from "./github.ts";

const EXECUTABLE_TTL = "1 minute";
const BRANCHES_PER_REQUEST = 25;
const MERGE_BASE_CAPACITY = 500;
const MERGE_BASE_TTL = "10 minutes";
const MERGE_BASE_RETRY_DELAY = "1 minute";
const MERGE_BASE_LIMITS = { timeout: Duration.toMillis("5 seconds") };
const MERGE_BASE_CONCURRENCY = 8;
const WITHOUT_FILES = "per_page=1&page=2";
const CHECKS_START_MS = Duration.toMillis("1 minute");
const DETAILS_LIMITS = { timeout: COMMAND_TIMEOUT_MS };
const MERGE_LIMITS = { timeout: Duration.toMillis("1 minute") };
const HEAD_CHANGED = "409";
const CAN_MERGE: ReadonlySet<string | null> = new Set(["ADMIN", "MAINTAIN", "WRITE"]);

const NOT_ON_GITHUB = "This repository isn’t on GitHub anymore.";
const COMMITS_PUSHED = "New commits were pushed. Review them, then try again.";
const UNCONFIRMED = "Starlight couldn’t confirm the merge. Check the pull request on GitHub.";

const REPOSITORY =
  /^(?:https:\/\/(?:[^@/]+@)?github\.com\/|(?:ssh:\/\/)?git@(?:ssh\.)?github\.com(?::\d+\/|[:/]))([^/]+)\/([^/]+?)(?:\.git)?\/?$/i;

const repositoryAt = (remoteUrl: string) => {
  const [, owner, name] = REPOSITORY.exec(remoteUrl) ?? [];
  return owner === undefined || name === undefined ? undefined : { owner, name };
};

const FOUND = `
  fragment found on PullRequestConnection {
    nodes {
      number title url state baseRefName headRefOid updatedAt isDraft isCrossRepository mergeable mergeStateStatus reviewDecision
      isMergeQueueEnabled isInMergeQueue
      statusCheckRollup { state }
      commits(last: 50) { nodes { commit { oid } } }
    }
  }
`;

const DETAILS = `
  query($owner: String!, $name: String!, $number: Int!) {
    repository(owner: $owner, name: $name) {
      pullRequest(number: $number) {
        baseRefName headRefOid additions deletions
        commits(last: 100) {
          pageInfo { hasPreviousPage }
          nodes { commit { message parents { totalCount } } }
        }
      }
    }
  }
`;

const READ_DETAILS = `.data.repository.pullRequest | {
  target: .baseRefName,
  head: .headRefOid,
  lineTotals: { added: .additions, removed: .deletions },
  commits: [
    .commits.nodes[].commit | select(.parents.totalCount < 2) | .message | split("\\n")[0] // ""
  ],
  partial: .commits.pageInfo.hasPreviousPage
}`;

const decodeDetails = Schema.decodeUnknownEffect(Schema.fromJsonString(PullRequestDetails));

const MERGE_SETTINGS =
  "viewerPermission viewerDefaultMergeMethod squashMergeAllowed mergeCommitAllowed rebaseMergeAllowed";

const MergeSettings = Schema.Struct({
  viewerPermission: Schema.NullOr(Schema.String),
  viewerDefaultMergeMethod: Schema.String,
  squashMergeAllowed: Schema.Boolean,
  mergeCommitAllowed: Schema.Boolean,
  rebaseMergeAllowed: Schema.Boolean,
});
type MergeSettings = typeof MergeSettings.Type;

const PullRequestNode = Schema.Struct({
  number: Schema.Number,
  title: Schema.String,
  url: Schema.String,
  state: Schema.Literals(["OPEN", "CLOSED", "MERGED"]),
  baseRefName: Schema.String,
  headRefOid: ObjectId,
  updatedAt: Schema.String,
  isDraft: Schema.Boolean,
  isCrossRepository: Schema.Boolean,
  mergeable: Schema.String,
  mergeStateStatus: Schema.String,
  reviewDecision: Schema.NullOr(Schema.String),
  isMergeQueueEnabled: Schema.Boolean,
  isInMergeQueue: Schema.Boolean,
  statusCheckRollup: Schema.NullOr(Schema.Struct({ state: Schema.String })),
  commits: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({ commit: Schema.Struct({ oid: Schema.String }) })),
  }),
});
type PullRequestNode = typeof PullRequestNode.Type;

const Response = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({
      data: Schema.Struct({
        repository: Schema.NullOr(
          Schema.Record(Schema.String, Schema.Struct({ nodes: Schema.Array(PullRequestNode) })),
        ),
        settings: Schema.NullOr(MergeSettings),
      }),
    }),
    Schema.Struct({ status: Schema.Literal("401") }),
  ]),
);
const decodeResponse = Schema.decodeUnknownEffect(Response);

const MergeResponse = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({ merged: Schema.Literal(true) }),
    Schema.Struct({ message: Schema.String, status: Schema.optionalKey(Schema.String) }),
  ]),
);
const decodeMergeResponse = Schema.decodeUnknownEffect(MergeResponse);

const decodeObjectId = Schema.decodeUnknownEffect(ObjectId);

const comparisonPath = (owner: string, name: string, { baseRefName, headRefOid }: PullRequestNode) =>
  `repos/${owner}/${name}/compare/${encodeURIComponent(baseRefName)}...${headRefOid}?${WITHOUT_FILES}`;

const aliasOf = (index: number) => `branch${index}`;

const queryFor = (branches: ReadonlyArray<string>) => {
  const aliases = branches.map((_, index) => aliasOf(index));
  const variables = ["owner", "name", ...aliases].map((name) => `$${name}: String!`);
  const searches = aliases.map(
    (alias) =>
      `${alias}: pullRequests(headRefName: $${alias}, first: 10, orderBy: { field: CREATED_AT, direction: DESC }) { ...found }`,
  );
  const repository = "repository(owner: $owner, name: $name)";
  return `query(${variables.join(", ")}) { ${repository} { ${searches.join(" ")} } settings: ${repository} { ${MERGE_SETTINGS} } } ${FOUND}`;
};

const requestFor = (owner: string, name: string, branches: ReadonlyArray<string>) => [
  "api",
  "graphql",
  "--hostname",
  HOST,
  ...Object.entries({
    query: queryFor(branches),
    owner,
    name,
    ...Object.fromEntries(branches.map((branch, index) => [aliasOf(index), branch])),
  }).flatMap(([key, value]) => ["--raw-field", `${key}=${value}`]),
];

const stateOf = ({ state, isDraft }: PullRequestNode): PullRequest["state"] => {
  if (state === "MERGED") return "merged";
  if (state === "CLOSED") return "closed";
  return isDraft ? "draft" : "open";
};

const methodsIn = (settings: MergeSettings) => {
  const allowed = {
    squash: settings.squashMergeAllowed,
    merge: settings.mergeCommitAllowed,
    rebase: settings.rebaseMergeAllowed,
  };
  const preferred = settings.viewerDefaultMergeMethod.toLowerCase();
  return MergeMethod.literals
    .filter((method) => allowed[method])
    .toSorted((a, b) => Number(b === preferred) - Number(a === preferred));
};

const mergeOf = (node: PullRequestNode, settings: MergeSettings | null): MergeRoute | null => {
  if (!settings || !CAN_MERGE.has(settings.viewerPermission) || node.isInMergeQueue) return null;
  if (node.isMergeQueueEnabled) return { _tag: "Queue" };
  const methods = methodsIn(settings);
  return Arr.isReadonlyArrayNonEmpty(methods) ? { _tag: "Direct", methods } : null;
};

const toFound = (branch: string, node: PullRequestNode, settings: MergeSettings | null, now: number) => {
  const { number, title, url, mergeable, mergeStateStatus, reviewDecision, statusCheckRollup, commits } =
    node;
  const state = stateOf(node);
  const checks = statusCheckRollup?.state;
  const checksMayStart = checks === undefined && now - Date.parse(node.updatedAt) < CHECKS_START_MS;
  const checking =
    node.state === "OPEN" &&
    (mergeable === "UNKNOWN" || checks === "PENDING" || checks === "EXPECTED" || checksMayStart);
  const mergeAllowed = mergeStateStatus === "CLEAN" || mergeStateStatus === "HAS_HOOKS";
  return {
    branch,
    target: node.baseRefName,
    head: node.headRefOid,
    number,
    title,
    url,
    state,
    checking,
    merge: mergeOf(node, settings),
    commits: commits.nodes.map(({ commit }) => commit.oid),
    notices: {
      conflict: mergeable === "CONFLICTING",
      checksFailed: checks === "FAILURE" || checks === "ERROR",
      changesRequested: reviewDecision === "CHANGES_REQUESTED",
      ready: state === "open" && mergeAllowed && !checking,
    },
  };
};

export const GitHubPullRequestsLive = Layer.effect(PullRequestHost)(
  Effect.gen(function* () {
    const executable = yield* Effect.cachedWithTTL(findExecutable, EXECUTABLE_TTL);

    const mergeBases = yield* Cache.makeWith(
      Effect.fnUntraced(function* (path: string) {
        const file = yield* requireExecutable(executable);
        const args = ["api", path, "--hostname", HOST, "--jq", ".merge_base_commit.sha"];
        return yield* decodeObjectId((yield* completeOutput(file, args, MERGE_BASE_LIMITS)).trim());
      }),
      {
        capacity: MERGE_BASE_CAPACITY,
        timeToLive: (found) => (Exit.isSuccess(found) ? MERGE_BASE_TTL : MERGE_BASE_RETRY_DELAY),
      },
    );

    const findMergeBase = (owner: string, name: string, node: PullRequestNode) =>
      node.state === "OPEN"
        ? Effect.orElseSucceed(Cache.get(mergeBases, comparisonPath(owner, name, node)), () => null)
        : Effect.succeed(null);

    const request = Effect.fnUntraced(function* (
      file: string,
      owner: string,
      name: string,
      branches: ReadonlyArray<string>,
    ) {
      const response = yield* decodeResponse(yield* output(file, requestFor(owner, name, branches)));
      const { repository, settings } =
        "data" in response ? response.data : { repository: null, settings: null };
      const now = yield* Clock.currentTimeMillis;
      const nodes = branches.flatMap((branch, index) =>
        (repository?.[aliasOf(index)]?.nodes ?? [])
          .filter(({ isCrossRepository }) => !isCrossRepository)
          .map((node) => ({ branch, node })),
      );
      return yield* Effect.forEach(
        nodes,
        ({ branch, node }) =>
          Effect.map(findMergeBase(owner, name, node), (mergeBase) => ({
            ...toFound(branch, node, settings, now),
            mergeBase,
          })),
        { concurrency: MERGE_BASE_CONCURRENCY },
      );
    });

    return PullRequestHost.of({
      repositoryName: (remoteUrl) => {
        const repository = repositoryAt(remoteUrl);
        return repository ? `${repository.owner}/${repository.name}` : null;
      },
      find: Effect.fn("GitHubPullRequests.find")(
        function* (remoteUrl, branches) {
          const repository = repositoryAt(remoteUrl);
          if (!repository) return [];
          const file = yield* executable;
          if (Option.isNone(file)) return [];
          const found = yield* Effect.forEach(Arr.chunksOf(branches, BRANCHES_PER_REQUEST), (chunk) =>
            request(file.value, repository.owner, repository.name, chunk),
          );
          return found.flat();
        },
        Effect.catch((error) =>
          needsSignIn(error) ? Effect.succeed([]) : Effect.fail(new PullRequestsUnavailable()),
        ),
      ),
      details: Effect.fn("GitHubPullRequests.details")(
        function* (remoteUrl, number) {
          const repository = repositoryAt(remoteUrl);
          if (!repository) return yield* new PullRequestDetailsUnavailable();
          const file = yield* requireExecutable(executable);
          const args = [
            "api",
            "graphql",
            "--hostname",
            HOST,
            "--raw-field",
            `query=${DETAILS}`,
            "--raw-field",
            `owner=${repository.owner}`,
            "--raw-field",
            `name=${repository.name}`,
            "--field",
            `number=${number}`,
            "--jq",
            READ_DETAILS,
          ];
          return yield* decodeDetails(yield* completeOutput(file, args, DETAILS_LIMITS));
        },
        Effect.mapError(() => new PullRequestDetailsUnavailable()),
      ),
      merge: Effect.fn("GitHubPullRequests.merge")(
        function* (remoteUrl, { number, head, method }) {
          const repository = repositoryAt(remoteUrl);
          if (!repository) return yield* new MergeFailed({ reason: NOT_ON_GITHUB });
          const file = yield* requireExecutable(executable);
          const args = [
            "api",
            `repos/${repository.owner}/${repository.name}/pulls/${number}/merge`,
            "--hostname",
            HOST,
            "--method",
            "PUT",
            "--raw-field",
            `sha=${head}`,
            "--raw-field",
            `merge_method=${method}`,
          ];
          const response = yield* decodeMergeResponse(yield* output(file, args, MERGE_LIMITS));
          if ("merged" in response) return;
          const reason = response.status === HEAD_CHANGED ? COMMITS_PUSHED : response.message;
          return yield* new MergeFailed({ reason });
        },
        Effect.mapError((error) =>
          error instanceof MergeFailed ? error : new MergeFailed({ reason: UNCONFIRMED }),
        ),
      ),
    });
  }),
);
