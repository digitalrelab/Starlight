import type { Checks, ChecksStatus } from "@starlight/contracts";
import type { GitHubChecks } from "@starlight/core";
import { Effect, Schema } from "effect";
import { findGitHub } from "#adapters/cli/github.ts";
import { output } from "#adapters/command.ts";
import { requireExecutable } from "#adapters/executable.ts";

const EXECUTABLE_TTL = "1 minute";

const QUERY = `
  query ($owner: String!, $name: String!, $commit: GitObjectID!) {
    repository(owner: $owner, name: $name) {
      object(oid: $commit) {
        ... on Commit {
          messageHeadline
          url
          status { contexts { context state } }
          checkSuites(first: 100) {
            pageInfo { hasNextPage }
            nodes {
              status
              conclusion
              app { name }
              workflowRun { workflow { name } }
              checkRuns(first: 100, filterBy: { checkType: LATEST }) {
                nodes { name status conclusion }
              }
            }
          }
        }
      }
    }
  }
`;

const UNREACHABLE = "Couldn’t check GitHub. Check your connection, and your account in Settings › Git.";
const NOT_FOUND = "GitHub doesn’t have that commit, or you can’t see it. Push it first.";
const TOO_MANY = "That commit has too many checks to follow.";

type State = Exclude<ChecksStatus, "waiting">;

const PRIORITY: ReadonlyArray<State> = ["running", "failed", "blocked", "cancelled", "passed"];

const CONCLUSIONS = {
  ACTION_REQUIRED: "blocked",
  CANCELLED: "cancelled",
  FAILURE: "failed",
  NEUTRAL: "passed",
  SKIPPED: "passed",
  STALE: "cancelled",
  STARTUP_FAILURE: "failed",
  SUCCESS: "passed",
  TIMED_OUT: "failed",
} as const satisfies Record<string, State>;

const CONTEXTS = {
  ERROR: "failed",
  EXPECTED: "running",
  FAILURE: "failed",
  PENDING: "running",
  SUCCESS: "passed",
} as const satisfies Record<string, State>;

const keysOf = <K extends string>(record: Readonly<Record<K, State>>) => Object.keys(record) as Array<K>;

const Progress = {
  status: Schema.Literals(["COMPLETED", "IN_PROGRESS", "PENDING", "QUEUED", "REQUESTED", "WAITING"]),
  conclusion: Schema.NullOr(Schema.Literals(keysOf(CONCLUSIONS))),
};

const Run = Schema.Struct({ name: Schema.String, ...Progress });

const Suite = Schema.Struct({
  ...Progress,
  app: Schema.NullOr(Schema.Struct({ name: Schema.String })),
  workflowRun: Schema.NullOr(Schema.Struct({ workflow: Schema.Struct({ name: Schema.String }) })),
  checkRuns: Schema.Struct({ nodes: Schema.Array(Run) }),
});

const Commit = Schema.Struct({
  messageHeadline: Schema.String,
  url: Schema.String,
  status: Schema.NullOr(
    Schema.Struct({
      contexts: Schema.Array(
        Schema.Struct({ context: Schema.String, state: Schema.Literals(keysOf(CONTEXTS)) }),
      ),
    }),
  ),
  checkSuites: Schema.Struct({
    pageInfo: Schema.Struct({ hasNextPage: Schema.Boolean }),
    nodes: Schema.Array(Suite),
  }),
});

const Response = Schema.fromJsonString(
  Schema.Struct({
    data: Schema.Struct({
      repository: Schema.NullOr(Schema.Struct({ object: Schema.NullOr(Commit) })),
    }),
  }),
);

interface Item {
  readonly name: string;
  readonly state: State;
}

const stateOf = ({ status, conclusion }: Pick<typeof Run.Type, "status" | "conclusion">): State => {
  if (status === "WAITING") return "blocked";
  return status === "COMPLETED" && conclusion !== null ? CONCLUSIONS[conclusion] : "running";
};

const hasStarted = ({ status, workflowRun, checkRuns }: typeof Suite.Type) =>
  status === "COMPLETED" || workflowRun !== null || checkRuns.nodes.length > 0;

const toItem = (suite: typeof Suite.Type): Item => ({
  name: suite.workflowRun?.workflow.name ?? suite.app?.name ?? "Checks",
  state: stateOf(suite),
});

const itemsIn = (suite: typeof Suite.Type): ReadonlyArray<Item> => {
  const runs = suite.checkRuns.nodes.map((run) => ({ name: run.name, state: stateOf(run) }));
  const whole = toItem(suite);
  return runs.length === 0 || (whole.state === "failed" && !runs.some(({ state }) => state === "failed"))
    ? [...runs, whole]
    : runs;
};

const toChecks = ({ repository, commit }: GitHubChecks, found: typeof Commit.Type): Checks => {
  const suites = found.checkSuites.nodes.filter(hasStarted);
  const contexts = (found.status?.contexts ?? []).map(({ context, state }) => ({
    name: context,
    state: CONTEXTS[state],
  }));
  const overall = new Set([...suites.map(toItem), ...contexts].map(({ state }) => state));
  const items = [...suites.flatMap(itemsIn), ...contexts];
  return {
    _tag: "Checks",
    title: found.messageHeadline,
    url: `${found.url}/checks`,
    repository,
    commit,
    status: PRIORITY.find((state) => overall.has(state)) ?? "waiting",
    total: items.length,
    finished: items.filter(({ state }) => state !== "running" && state !== "blocked").length,
    failed: items.filter(({ state }) => state === "failed").map(({ name }) => name),
  };
};

export const makeGitHubChecks = Effect.gen(function* () {
  const executable = yield* Effect.cachedWithTTL(requireExecutable(findGitHub), EXECUTABLE_TTL);

  return Effect.fnUntraced(function* (target: GitHubChecks) {
    const [owner, name] = target.repository.split("/");
    const fields = [`query=${QUERY}`, `owner=${owner}`, `name=${name}`, `commit=${target.commit}`];
    const { data } = yield* executable.pipe(
      Effect.flatMap((file) =>
        output(file, ["api", "graphql", ...fields.flatMap((field) => ["--raw-field", field])]),
      ),
      Effect.flatMap(Schema.decodeUnknownEffect(Response)),
      Effect.mapError(() => new Error(UNREACHABLE)),
    );
    const commit = data.repository?.object;
    if (!commit) return yield* Effect.fail(new Error(NOT_FOUND));
    if (commit.checkSuites.pageInfo.hasNextPage) return yield* Effect.fail(new Error(TOO_MANY));
    return toChecks(target, commit);
  });
});
