import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { type GitHubDeviceCode, type GitHubStatus, GitSetupFailed } from "@starlight/contracts";
import { GitHub } from "@starlight/core";
import { Effect, Layer, Option, PubSub, Queue, Schema, Stream } from "effect";
import { findCommand, output, requireExecutable } from "./cli.ts";
import { runCommand } from "./command.ts";
import { asError } from "./error.ts";
import { fetchOk } from "./http.ts";
import { parseVersion } from "./version.ts";

const HOST = "github.com";
const DEVICE_URL = `https://${HOST}/login/device`;
const RELEASES = `https://${HOST}/cli/cli/releases`;
const HOME_BIN = ".local/bin";
const INSTALL_TIMEOUT = "10 minutes";
const DEVICE_CODE = /one-time code: (\S+)\s/;
const SIGN_IN = ["auth", "login", "--hostname", HOST, "--web", "--skip-ssh-key"];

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

const OUTDATED: GitHubStatus = {
  _tag: "Failed",
  message: "Your GitHub CLI is too old. Update gh and refresh.",
};
const UNREACHABLE: GitHubStatus = {
  _tag: "Failed",
  message: "Couldn’t check your GitHub account. Check your connection and refresh.",
};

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
  if (account.state !== "success" || account.login === undefined) return UNREACHABLE;
  return { _tag: "Ready", account: account.login } as const;
}).pipe(
  Effect.catch((error) => Effect.succeed(error.message.includes("unknown flag") ? OUTDATED : UNREACHABLE)),
);

const attempt = <A>(task: (signal: AbortSignal) => Promise<A>) =>
  Effect.tryPromise({ try: task, catch: asError });

const download = <A>(task: (signal: AbortSignal) => Promise<A>) =>
  Effect.tryPromise({
    try: task,
    catch: () => new Error("Couldn’t download the GitHub CLI. Check your connection and try again."),
  });

const setupFailed = ({ message }: Error) => new GitSetupFailed({ reason: message });

const install = Effect.gen(function* () {
  const bin = join(homedir(), HOME_BIN);
  const directory = yield* Effect.acquireRelease(
    attempt(async () => {
      await mkdir(bin, { recursive: true });
      return mkdtemp(join(bin, ".gh-"));
    }),
    (path) => Effect.ignore(attempt(() => rm(path, { recursive: true, force: true }))),
  );
  const version = yield* download((signal) =>
    fetchOk(`${RELEASES}/latest`, { method: "HEAD", signal }).then(({ url }) => parseVersion(url)),
  );
  const name = `gh_${version}_macOS_${process.arch === "arm64" ? "arm64" : "amd64"}`;
  const archive = join(directory, "gh.zip");
  const content = yield* download((signal) =>
    fetchOk(`${RELEASES}/download/v${version}/${name}.zip`, { signal }).then((response) =>
      response.arrayBuffer(),
    ),
  );
  yield* attempt((signal) => writeFile(archive, new Uint8Array(content), { signal }));
  yield* output("/usr/bin/ditto", ["-xk", archive, directory]);
  yield* attempt(() => rename(join(directory, name, "bin/gh"), join(bin, "gh")));
}).pipe(
  Effect.scoped,
  Effect.timeoutOrElse({
    duration: INSTALL_TIMEOUT,
    orElse: () => Effect.fail(new Error("The download took too long.")),
  }),
  Effect.mapError(setupFailed),
);

const signIn = Stream.callback<string, GitSetupFailed>((queue) =>
  Effect.gen(function* () {
    const file = yield* requireExecutable(findExecutable);
    const onStderr = (stderr: string) => {
      const code = DEVICE_CODE.exec(stderr)?.[1];
      if (code !== undefined) Queue.offerUnsafe(queue, code);
    };
    yield* attempt((signal) => runCommand({ file, args: SIGN_IN, onStderr }, signal));
    yield* Queue.end(queue);
  }).pipe(Effect.mapError(setupFailed)),
).pipe(
  Stream.changes,
  Stream.map((code): GitHubDeviceCode => ({ code, url: DEVICE_URL })),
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
