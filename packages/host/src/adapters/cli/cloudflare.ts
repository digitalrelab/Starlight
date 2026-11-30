import { homedir } from "node:os";
import { join } from "node:path";
import type { CliStatus } from "@starlight/contracts";
import { Effect, Option, Schema } from "effect";
import { COMMAND_TIMEOUT_MS, completeOutput, type Environment, runCommand } from "#adapters/command.ts";
import { attempt } from "#adapters/error.ts";
import { isExecutable, loginEnv, requireExecutable } from "#adapters/executable.ts";
import { parseVersion } from "#adapters/version.ts";
import { makeCli } from "./make-cli.ts";

const PREFIX = join(homedir(), ".local");
const INSTALLED = join(PREFIX, "bin/cloudflare");
const OLDEST_NODE = 22;
const OLDEST_CLI = 1;
const INSTALL = [
  "install",
  "--global",
  "--prefix",
  PREFIX,
  "--ignore-scripts",
  "--no-audit",
  "--no-fund",
  "cf@latest",
];
const SIGN_IN = ["auth", "login", "--force", "--no-browser"];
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

const findExecutable = Effect.fnUntraced(function* (env: Environment) {
  const file = (yield* isExecutable(INSTALLED)) ? INSTALLED : "cloudflare";
  return (yield* isSupported(file, OLDEST_CLI, env)) ? Option.some(file) : Option.none<string>();
});

const status: Effect.Effect<CliStatus> = Effect.gen(function* () {
  const env = yield* environment;
  const executable = yield* findExecutable(env);
  if (Option.isNone(executable))
    return (yield* isSupported("node", OLDEST_NODE, env))
      ? ({ _tag: "NotInstalled" } as const)
      : ({ _tag: "NeedsNode", oldest: OLDEST_NODE } as const);
  const found = yield* read(executable.value, GET_ACCOUNT, env).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Account)),
  );
  if (!found.authenticated) return SIGNED_OUT;
  if (found.tokenValid === false) return INVALID_TOKEN;
  const account = found.email ?? found.accounts[0]?.name;
  return found.tokenValid === null || account === undefined
    ? UNCONFIRMED
    : ({ _tag: "Ready", account } as const);
}).pipe(Effect.orElseSucceed(() => UNCONFIRMED));

const install = Effect.gen(function* () {
  const env = yield* environment;
  yield* attempt((signal) => runCommand({ file: "npm", args: INSTALL, env }, signal)).pipe(
    Effect.mapError(
      () => new Error("Couldn’t install the Cloudflare CLI. Check your connection and try again."),
    ),
  );
  if (Option.isNone(yield* findExecutable(env)))
    return yield* Effect.fail(new Error("The Cloudflare CLI couldn’t start. Update Node.js and try again."));
});

const signIn = Effect.gen(function* () {
  const env = yield* environment;
  return { file: yield* requireExecutable(findExecutable(env)), args: SIGN_IN, env };
});

export const makeCloudflare = makeCli({
  status,
  install,
  signIn,
  readCode: (stderr) => {
    const [, url, code] = DEVICE_CODE.exec(stderr) ?? [];
    return url === undefined || code === undefined ? undefined : { url, code };
  },
});
