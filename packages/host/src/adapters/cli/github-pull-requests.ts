import { ObjectId, type PullRequest, PullRequestsUnavailable } from "@starlight/contracts";
import { PullRequestHost } from "@starlight/core";
import { Array as Arr, Cache, Clock, Duration, Effect, Exit, Layer, Option, Schema } from "effect";
import { completeOutput, output } from "#adapters/command.ts";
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

const REPOSITORY =
  /^(?:https:\/\/(?:[^@/]+@)?github\.com\/|(?:ssh:\/\/)?git@(?:ssh\.)?github\.com(?::\d+\/|[:/]))([^/]+)\/([^/]+?)(?:\.git)?\/?$/i;

const FOUND = `
  fragment found on PullRequestConnection {
    nodes {
      number url state baseRefName headRefOid updatedAt isDraft isCrossRepository mergeable mergeStateStatus reviewDecision
      statusCheckRollup { state }
      commits(last: 50) { nodes { commit { oid } } }
    }
  }
`;

const PullRequestNode = Schema.Struct({
  number: Schema.Number,
  url: Schema.String,
  state: Schema.Literals(["OPEN", "CLOSED", "MERGED"]),
  baseRefName: Schema.String,
  headRefOid: Schema.String,
  updatedAt: Schema.String,
  isDraft: Schema.Boolean,
  isCrossRepository: Schema.Boolean,
  mergeable: Schema.String,
  mergeStateStatus: Schema.String,
  reviewDecision: Schema.NullOr(Schema.String),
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
      }),
    }),
    Schema.Struct({ status: Schema.Literal("401") }),
  ]),
);
const decodeResponse = Schema.decodeUnknownEffect(Response);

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
  return `query(${variables.join(", ")}) { repository(owner: $owner, name: $name) { ${searches.join(" ")} } } ${FOUND}`;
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

const toFound = (branch: string, node: PullRequestNode, now: number) => {
  const { number, url, mergeable, mergeStateStatus, reviewDecision, statusCheckRollup, commits } = node;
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
    number,
    url,
    state,
    checking,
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
      const repository = "data" in response ? response.data.repository : null;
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
            ...toFound(branch, node, now),
            mergeBase,
          })),
        { concurrency: MERGE_BASE_CONCURRENCY },
      );
    });

    return PullRequestHost.of({
      find: Effect.fn("GitHubPullRequests.find")(
        function* (remoteUrl, branches) {
          const [, owner, name] = REPOSITORY.exec(remoteUrl) ?? [];
          if (owner === undefined || name === undefined) return [];
          const file = yield* executable;
          if (Option.isNone(file)) return [];
          const found = yield* Effect.forEach(Arr.chunksOf(branches, BRANCHES_PER_REQUEST), (chunk) =>
            request(file.value, owner, name, chunk),
          );
          return found.flat();
        },
        Effect.catch((error) =>
          needsSignIn(error) ? Effect.succeed([]) : Effect.fail(new PullRequestsUnavailable()),
        ),
      ),
    });
  }),
);
