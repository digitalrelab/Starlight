import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { type GitHubDeviceCode, type GitHubStatus, GitSetupFailed } from "@starlight/contracts";
import { GitHub } from "@starlight/core";
import { Cause, Effect, Layer, Option, PubSub, Queue, Schema, Stream } from "effect";
import { asError } from "./agent.ts";
import { findCommand, output } from "./cli.ts";
import { parseVersion } from "./version.ts";

const HOST = "github.com";
const DEVICE_URL = `https://${HOST}/login/device`;
const RELEASES = `https://${HOST}/cli/cli/releases`;
const HOME_BIN = ".local/bin";
const INSTALL_TIMEOUT = "10 minutes";
const DEVICE_CODE = /one-time code: (\S+)\s/;
const STDERR_TAIL = 4096;

const findExecutable = findCommand("gh", [`${HOME_BIN}/gh`]);

const AuthStatus = Schema.fromJsonString(
  Schema.Struct({
    hosts: Schema.Struct({
      [HOST]: Schema.optionalKey(
        Schema.Array(
          Schema.Struct({
            state: Schema.String,
            login: Schema.optionalKey(Schema.String),
            error: Schema.optionalKey(Schema.String),
          }),
        ),
      ),
    }),
  }),
);

const failed = (message: string): GitHubStatus => ({ _tag: "Failed", message });

const readAccount = (executable: string) =>
  output(executable, ["auth", "status", "--active", "--hostname", HOST, "--json", "hosts"]).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(AuthStatus)),
    Effect.map(({ hosts }) => hosts[HOST]?.[0]),
  );

const status: Effect.Effect<GitHubStatus> = Effect.gen(function* () {
  const executable = yield* findExecutable;
  if (Option.isNone(executable)) return { _tag: "NotInstalled" } as const;
  const account = yield* readAccount(executable.value);
  if (!account || account.error?.startsWith("HTTP 401")) return { _tag: "SignedOut" } as const;
  if (account.state !== "success" || account.login === undefined)
    return failed("Couldn’t check your GitHub account. Check your connection and refresh.");
  return { _tag: "Ready", account: account.login } as const;
}).pipe(
  Effect.catch((error) =>
    Effect.succeed(
      failed(
        error.message.includes("unknown flag")
          ? "Your GitHub CLI is too old. Update gh and refresh."
          : "Couldn’t read your account from the GitHub CLI.",
      ),
    ),
  ),
);

const attempt = <A>(task: (signal: AbortSignal) => Promise<A>) =>
  Effect.tryPromise({ try: task, catch: asError });

const fetchOk = async (url: string, options: RequestInit) => {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Couldn’t download the GitHub CLI (HTTP ${response.status}).`);
  return response;
};

const install = Effect.gen(function* () {
  const bin = join(homedir(), HOME_BIN);
  const directory = yield* Effect.acquireRelease(
    attempt(async () => {
      await mkdir(bin, { recursive: true });
      return mkdtemp(join(bin, ".gh-"));
    }),
    (path) => Effect.ignore(attempt(() => rm(path, { recursive: true, force: true }))),
  );
  const latest = yield* attempt((signal) => fetchOk(`${RELEASES}/latest`, { method: "HEAD", signal }));
  const version = parseVersion(latest.url);
  const name = `gh_${version}_macOS_${process.arch === "arm64" ? "arm64" : "amd64"}`;
  const archive = join(directory, "gh.zip");
  yield* attempt(async (signal) => {
    const response = await fetchOk(`${RELEASES}/download/v${version}/${name}.zip`, { signal });
    await writeFile(archive, new Uint8Array(await response.arrayBuffer()), { signal });
  });
  yield* output("/usr/bin/ditto", ["-xk", archive, directory]);
  yield* attempt(() => rename(join(directory, name, "bin/gh"), join(bin, "gh")));
}).pipe(
  Effect.scoped,
  Effect.timeoutOrElse({
    duration: INSTALL_TIMEOUT,
    orElse: () => Effect.fail(new Error("The download took too long.")),
  }),
  Effect.mapError(({ message }) => new GitSetupFailed({ reason: message })),
);

const signIn = Stream.callback<GitHubDeviceCode, GitSetupFailed>((queue) =>
  Effect.gen(function* () {
    const executable = yield* findExecutable;
    if (Option.isNone(executable)) return yield* new GitSetupFailed({ reason: "Install it first." });

    const fail = (reason: string) => Queue.failCauseUnsafe(queue, Cause.fail(new GitSetupFailed({ reason })));

    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const child = spawn(
          executable.value,
          ["auth", "login", "--hostname", HOST, "--web", "--skip-ssh-key"],
          { stdio: ["ignore", "ignore", "pipe"] },
        );
        let stderr = "";
        let offered = false;
        child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
          stderr = (stderr + chunk).slice(-STDERR_TAIL);
          const code = offered ? undefined : DEVICE_CODE.exec(stderr)?.[1];
          if (code === undefined) return;
          offered = true;
          Queue.offerUnsafe(queue, { code, url: DEVICE_URL });
        });
        child.on("error", ({ message }) => fail(message));
        child.on("close", (exitCode) => {
          if (exitCode === 0) Queue.endUnsafe(queue);
          else fail(stderr.trim().split("\n").at(-1)?.trim() || "GitHub sign-in didn’t finish.");
        });
        return child;
      }),
      (child) => Effect.sync(() => child.kill()),
    );
  }),
);

export const GitHubLive = Layer.effect(GitHub)(
  Effect.gen(function* () {
    const cancellations = yield* PubSub.unbounded<void>();
    const cancelled = Effect.scoped(Effect.flatMap(PubSub.subscribe(cancellations), PubSub.take));
    return GitHub.of({
      status,
      install: Effect.raceFirst(install, cancelled),
      signIn: Stream.interruptWhen(signIn, cancelled),
      cancelSetup: Effect.asVoid(PubSub.publish(cancellations, undefined)),
    });
  }),
);
