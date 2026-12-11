import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { NodeRuntime } from "@effect/platform-node";
import {
  ClaudeCodeProvider,
  CodexProvider,
  HostChannel,
  LocalSource,
  StarchiveEnvironment,
} from "@starlight/contracts";
import {
  AgentProviderDrivers,
  CoreLive,
  DatabaseMeter,
  IdGenerator,
  RepositoryDrivers,
  SourceDrivers,
} from "@starlight/core";
import { Effect, Layer, Option, Queue, Schema } from "effect";
import { AppBadgeLive } from "./adapters/app-badge.ts";
import { ChatFileStoreLive } from "./adapters/chat-files.ts";
import { makeClaudeCodeDriver } from "./adapters/claude-code/index.ts";
import { makeCodexDriver } from "./adapters/codex/index.ts";
import { GitHubPullRequestsLive } from "./adapters/cli/github-pull-requests.ts";
import { ClisLive } from "./adapters/cli/index.ts";
import { CommandRunnerLive } from "./adapters/command-runner.ts";
import { FileTokensLive } from "./adapters/file-tokens.ts";
import { GitLive } from "./adapters/git/index.ts";
import { makeGitRepositories } from "./adapters/git/repositories.ts";
import { PdfTextLive } from "./adapters/pdf-text.ts";
import { PagePreviewsLive } from "./adapters/page-previews.ts";
import { ProcessRunnerLive } from "./adapters/process-runner.ts";
import { RenditionsLive } from "./adapters/renditions.ts";
import { Desktop, DesktopLive } from "./adapters/desktop.ts";
import { LocalServersLive } from "./adapters/local-servers.ts";
import { makeLocalSource } from "./adapters/local-source/index.ts";
import { CommandShellLive } from "./adapters/shell.ts";
import { SqliteLive } from "./adapters/sqlite/index.ts";
import { McpServersLive } from "./adapters/mcp/index.ts";
import { StarchiveLive } from "./adapters/starchive/index.ts";
import { requireEnv } from "./require-env.ts";
import { LifecycleServerLive } from "./rpc/lifecycle-server.ts";
import { HostServerLive } from "./rpc/server.ts";
import { type MainPortLike, serve } from "./rpc/transport.ts";

interface Connection {
  readonly channel: Exclude<HostChannel, { readonly _tag: "Desktop" }>;
  readonly port: MainPortLike;
}

interface ParentPort {
  on(
    event: "message",
    listener: (event: { data: unknown; ports: ReadonlyArray<MainPortLike> }) => void,
  ): void;
}

const parentPort = (process as unknown as { parentPort?: ParentPort }).parentPort;
if (!parentPort) throw new Error("host must run inside an Electron utilityProcess");

const databasePath = requireEnv("STARLIGHT_DATABASE_PATH");
const agentDir = requireEnv("STARLIGHT_AGENT_PATH");
mkdirSync(agentDir, { recursive: true });
const chatFilesDir = requireEnv("STARLIGHT_CHAT_FILES_PATH");
const worktreesDir = requireEnv("STARLIGHT_WORKTREES_PATH");
const starchiveEnvironment = Schema.decodeUnknownSync(StarchiveEnvironment)(
  requireEnv("STARLIGHT_STARCHIVE_ENVIRONMENT"),
);
const fileKey = Buffer.from(requireEnv("STARLIGHT_FILE_KEY"), "hex");
delete process.env["STARLIGHT_FILE_KEY"];

const decodeChannel = Schema.decodeUnknownOption(HostChannel);
const desktopPort = Promise.withResolvers<MainPortLike>();
const connections = Effect.runSync(Queue.unbounded<Connection>());

parentPort.on("message", ({ data, ports: [port] }) => {
  const channel = decodeChannel(data);
  if (!port || Option.isNone(channel)) return;
  if (channel.value._tag === "Desktop") desktopPort.resolve(port);
  else Queue.offerUnsafe(connections, { channel: channel.value, port });
});

const DesktopClientLive = DesktopLive(() => desktopPort.promise);

const SourceDriversLive = Layer.effect(SourceDrivers)(
  Effect.gen(function* () {
    return new Map([[LocalSource, makeLocalSource(yield* Desktop)]]);
  }),
).pipe(Layer.provide(DesktopClientLive));

const DesktopPortsLive = Layer.mergeAll(
  SourceDriversLive,
  RenditionsLive,
  PagePreviewsLive,
  AppBadgeLive,
).pipe(Layer.provide(DesktopClientLive));

const AgentProviderDriversLive = Layer.succeed(AgentProviderDrivers)(
  new Map([
    [ClaudeCodeProvider, makeClaudeCodeDriver(agentDir)],
    [CodexProvider, makeCodexDriver(agentDir)],
  ]),
);

const RepositoryDriversLive = Layer.effect(RepositoryDrivers)(
  Effect.map(makeGitRepositories(worktreesDir), (driver) => new Map([[LocalSource, driver]])),
);

const IdGeneratorLive = Layer.succeed(IdGenerator)({ next: Effect.sync(randomUUID) });

const DatabaseLive = SqliteLive(databasePath).pipe(Layer.provide(SourceDriversLive));

const DatabaseMeterLive = Layer.effect(DatabaseMeter)(DatabaseMeter).pipe(Layer.provide(DatabaseLive));

const HostLive = CoreLive.pipe(
  Layer.provide(
    Layer.mergeAll(
      DesktopPortsLive,
      AgentProviderDriversLive,
      RepositoryDriversLive,
      IdGeneratorLive,
      ChatFileStoreLive(chatFilesDir),
      CommandRunnerLive,
      CommandShellLive,
      DatabaseLive,
      FileTokensLive(fileKey),
      GitHubPullRequestsLive,
      LocalServersLive,
      PdfTextLive,
      ProcessRunnerLive,
    ),
  ),
  Layer.provideMerge(ClisLive),
  Layer.provideMerge(McpServersLive.pipe(Layer.provide(DesktopClientLive))),
  Layer.merge(GitLive),
  Layer.merge(StarchiveLive(starchiveEnvironment).pipe(Layer.provide(DesktopClientLive))),
  Layer.merge(DatabaseMeterLive),
);

const serveChannel = ({ channel, port }: Connection) =>
  channel._tag === "Client" ? serve(port, HostServerLive(channel.actor)) : serve(port, LifecycleServerLive);

const accept = (connection: Connection) =>
  serveChannel(connection).pipe(Effect.ignoreCause({ log: true }), Effect.forkChild);

const program = Effect.gen(function* () {
  yield* Effect.logInfo("host ready");
  return yield* Queue.take(connections).pipe(Effect.flatMap(accept), Effect.forever);
}).pipe(Effect.provide(HostLive));

NodeRuntime.runMain(program);
