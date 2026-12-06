import { dirname, join } from "node:path";
import { type CliStatus, SetupFailed } from "@starlight/contracts";
import type { CloudflareCommand } from "@starlight/core";
import { Duration, Effect, Exit, Schema } from "effect";
import { runProcess } from "#adapters/run-process.ts";
import { COMMAND_TIMEOUT_MS, completeOutput, type Environment } from "#adapters/command.ts";
import { isExecutable } from "#adapters/executable.ts";
import { HOME_BIN } from "#adapters/home-bin.ts";
import { loginEnv } from "#adapters/shell.ts";
import { parseVersion } from "#adapters/version.ts";
import { makeCli, type Run } from "./make-cli.ts";

const INSTALLED = join(HOME_BIN, "cloudflare");
const OLDEST_NODE = 22;
const OLDEST_CLI = 1;
const INSTALL = [
  "install",
  "--global",
  "--prefix",
  dirname(HOME_BIN),
  "--ignore-scripts",
  "--no-audit",
  "--no-fund",
  "cf@latest",
];
const SIGN_IN = ["auth", "login", "--force", "--no-browser"];
const SIGN_OUT = ["auth", "logout"];
const GET_ACCOUNT = ["auth", "whoami", "--json"];
const DEVICE_CODE = /please visit:\s+(https:\/\/dash\.cloudflare\.com\/\S+)\s+and enter the code:\s+(\S+)\s/;

const SIGNED_OUT: CliStatus = { _tag: "SignedOut" };
const INVALID_TOKEN: CliStatus = {
  _tag: "Failed",
  message: "Your Cloudflare API token isn’t valid. Replace or remove it, then restart Starlight.",
  canSignIn: false,
};
const UNCONFIRMED: CliStatus = {
  _tag: "Failed",
  message: "Couldn’t check your Cloudflare account. Refresh, or sign in again.",
  canSignIn: true,
};

const Account = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({ authenticated: Schema.Literal(false) }),
    Schema.Struct({
      authenticated: Schema.Literal(true),
      tokenValid: Schema.NullOr(Schema.Boolean),
      email: Schema.optionalKey(Schema.String),
      accounts: Schema.Array(Schema.Struct({ name: Schema.String })),
    }),
  ]),
);

const environment = Effect.map(loginEnv, (env): Environment => ({ ...env, DO_NOT_TRACK: "1" }));

const read = (file: string, args: ReadonlyArray<string>, env: Environment) =>
  completeOutput(file, args, { timeout: COMMAND_TIMEOUT_MS, env });

const isSupported = (file: string, oldestMajor: number, env: Environment) =>
  read(file, ["--version"], env).pipe(
    Effect.map((version) => Number.parseInt(parseVersion(version), 10) >= oldestMajor),
    Effect.orElseSucceed(() => false),
  );

const locate = Effect.map(isExecutable(INSTALLED), (installed) => (installed ? INSTALLED : "cloudflare"));

const missing = (env: Environment) =>
  Effect.map(isSupported("node", OLDEST_NODE, env), (hasNode): CliStatus =>
    hasNode ? { _tag: "NotInstalled" } : { _tag: "NeedsNode", oldest: OLDEST_NODE },
  );

const accountStatus = (executable: string, env: Environment) =>
  read(executable, GET_ACCOUNT, env).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Account)),
    Effect.map((found): CliStatus => {
      if (!found.authenticated) return SIGNED_OUT;
      if (found.tokenValid === false) return INVALID_TOKEN;
      const account = found.email ?? found.accounts[0]?.name;
      return found.tokenValid === null || account === undefined ? UNCONFIRMED : { _tag: "Ready", account };
    }),
    Effect.orElseSucceed(() => UNCONFIRMED),
  );

const inspect = Effect.gen(function* () {
  const env = yield* environment;
  const file = yield* locate;
  const [supported, account] = yield* Effect.all(
    [isSupported(file, OLDEST_CLI, env), accountStatus(file, env)],
    { concurrency: "unbounded" },
  );
  return { file, env, status: supported ? account : yield* missing(env) };
});

const install = Effect.fnUntraced(function* (run: Run) {
  const env = yield* environment;
  yield* run({ file: "npm", args: INSTALL, env }).pipe(
    Effect.mapError(
      () => new Error("Couldn’t install the Cloudflare CLI. Check your connection and try again."),
    ),
  );
  if (!(yield* isSupported(yield* locate, OLDEST_CLI, env)))
    return yield* Effect.fail(new Error("The Cloudflare CLI couldn’t start. Update Node.js and try again."));
});

const signIn = Effect.gen(function* () {
  return { file: yield* locate, args: SIGN_IN, env: yield* environment };
});

export const makeCloudflare = Effect.gen(function* () {
  const [inspection, forget] = yield* Effect.cachedInvalidateWithTTL(inspect, (exit) =>
    Exit.isSuccess(exit) && exit.value.status._tag === "Ready" ? Duration.infinity : Duration.zero,
  );

  const connect = Effect.gen(function* () {
    const { file, env, status } = yield* inspection;
    if (status._tag !== "Ready") return yield* Effect.fail(status);
    return (command: CloudflareCommand) =>
      runProcess({ ...command, file, env: { ...env, ...command.env } }).pipe(
        Effect.onExit((exit) => (Exit.isSuccess(exit) && exit.value.failure === null ? Effect.void : forget)),
      );
  });

  const cli = yield* makeCli({
    status: forget.pipe(
      Effect.andThen(inspection),
      Effect.map(({ status }) => status),
    ),
    install,
    signIn,
    readCode: (stderr) => {
      const [, url, code] = DEVICE_CODE.exec(stderr) ?? [];
      return url === undefined || code === undefined ? undefined : { url, code };
    },
  });

  const signOut = Effect.gen(function* () {
    yield* read(yield* locate, SIGN_OUT, yield* environment);
  }).pipe(
    Effect.ensuring(forget),
    Effect.mapError(() => new SetupFailed({ reason: "Couldn’t sign out of Cloudflare. Try again." })),
  );

  return { cli, connect, signOut };
});
