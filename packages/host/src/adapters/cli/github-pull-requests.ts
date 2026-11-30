import { PullRequestNotice, PullRequestsUnavailable } from "@starlight/contracts";
import { type FoundPullRequest, PullRequestHost } from "@starlight/core";
import { Array as Arr, Clock, Duration, Effect, Layer, Option, Schema } from "effect";
import { output } from "#adapters/command.ts";
import { findExecutable, HOST, needsSignIn } from "./github.ts";

const EXECUTABLE_TTL = "1 minute";
const BRANCHES_PER_REQUEST = 25;
const CHECKS_START_MS = Duration.toMillis("1 minute");

const REPOSITORY =
  /^(?:https:\/\/(?:[^@/]+@)?github\.com\/|(?:ssh:\/\/)?git@(?:ssh\.)?github\.com(?::\d+\/|[:/]))([^/]+)\/([^/]+?)(?:\.git)?\/?$/i;

const FOUND = `
  fragment found on PullRequestConnection {
    nodes {
      number url state updatedAt isDraft isCrossRepository mergeable mergeStateStatus reviewDecision
      statusCheckRollup { state }
      commits(last: 50) { nodes { commit { oid } } }
    }
  }
`;

const PullRequestNode = Schema.Struct({
  number: Schema.Number,
  url: Schema.String,
  state: Schema.Literals(["OPEN", "CLOSED", "MERGED"]),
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

const stateOf = ({ state, isDraft }: typeof PullRequestNode.Type) => {
  if (state === "MERGED") return "merged";
  if (state === "CLOSED") return "closed";
  return isDraft ? "draft" : "open";
};

const toFound = (branch: string, node: typeof PullRequestNode.Type, now: number): FoundPullRequest => {
  const { number, url, mergeable, mergeStateStatus, reviewDecision, statusCheckRollup, commits } = node;
  const state = stateOf(node);
  const open = node.state === "OPEN";
  const checks = statusCheckRollup?.state;
  const checksMayStart = checks === undefined && now - Date.parse(node.updatedAt) < CHECKS_START_MS;
  const checking =
    open && (mergeable === "UNKNOWN" || checks === "PENDING" || checks === "EXPECTED" || checksMayStart);
  const mergeAllowed = mergeStateStatus === "CLEAN" || mergeStateStatus === "HAS_HOOKS";
  const applies = {
    conflict: mergeable === "CONFLICTING",
    checksFailed: checks === "FAILURE" || checks === "ERROR",
    changesRequested: reviewDecision === "CHANGES_REQUESTED",
    ready: state === "open" && mergeAllowed && !checking,
  };
  return {
    branch,
    number,
    url,
    state,
    checking,
    commits: commits.nodes.map(({ commit }) => commit.oid),
    notices: open ? PullRequestNotice.literals.filter((each) => applies[each]) : [],
  };
};

export const GitHubPullRequestsLive = Layer.effect(PullRequestHost)(
  Effect.gen(function* () {
    const executable = yield* Effect.cachedWithTTL(findExecutable, EXECUTABLE_TTL);

    const request = Effect.fnUntraced(function* (
      file: string,
      owner: string,
      name: string,
      branches: ReadonlyArray<string>,
    ) {
      const response = yield* decodeResponse(yield* output(file, requestFor(owner, name, branches)));
      const repository = "data" in response ? response.data.repository : null;
      const now = yield* Clock.currentTimeMillis;
      return branches.flatMap((branch, index) =>
        (repository?.[aliasOf(index)]?.nodes ?? [])
          .filter(({ isCrossRepository }) => !isCrossRepository)
          .map((node) => toFound(branch, node, now)),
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
