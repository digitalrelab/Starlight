import { homedir } from "node:os";
import { join } from "node:path";
import type { CloudflareStatus } from "@starlight/contracts";
import { Cloudflare } from "@starlight/core";
import { Effect, Layer, Option, Schema, Stream } from "effect";
import { attempt, makeCancellation, setupFailed, signInWithCode } from "./cli-setup.ts";
import { COMMAND_TIMEOUT_MS, completeOutput, runCommand } from "./command.ts";
import { findCommand, loginPath, requireExecutable } from "./executable.ts";
import { isNewer, parseVersion } from "./version.ts";

const HOME_PREFIX = ".local";
const OLDEST_NODE = "22";
const OLDEST_CLI = "1";
const INSTALL_TIMEOUT = "10 minutes";
const INSTALL = [
  "install",
  "--global",
  "--prefix",
  join(homedir(), HOME_PREFIX),
  "--ignore-scripts",
  "--no-audit",
  "--no-fund",
  "cf@latest",
];
const SIGN_IN = ["auth", "login", "--force", "--no-browser"];
const GET_ACCOUNT = ["auth", "whoami", "--json"];
const DEVICE_CODE = /please visit:\s+(https:\/\/dash\.cloudflare\.com\/\S+)\s+and enter the code:\s+(\S+)\s/;

const SIGNED_OUT: CloudflareStatus = { _tag: "SignedOut" };
const UNREACHABLE: CloudflareStatus = {
  _tag: "Failed",
  message: "Couldn’t check your Cloudflare account. Refresh, or sign in again.",
};

type Environment = Readonly<Record<string, string>>;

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

const environment = Effect.map(loginPath, (path): Environment => ({
  DO_NOT_TRACK: "1",
  ...(Option.isSome(path) ? { PATH: path.value } : {}),
}));

const read = (file: string, args: ReadonlyArray<string>, env: Environment) =>
  completeOutput(file, args, { timeout: COMMAND_TIMEOUT_MS, env });

const isSupported = (file: string, oldest: string, env: Environment) =>
  read(file, ["--version"], env).pipe(
    Effect.map((version) => !isNewer(oldest, parseVersion(version))),
    Effect.orElseSucceed(() => false),
  );

const hasNode = (env: Environment) => isSupported("node", OLDEST_NODE, env);

const findExecutable = (env: Environment) =>
  Effect.gen(function* () {
    const found = yield* findCommand("cloudflare", [`${HOME_PREFIX}/bin/cloudflare`]);
    if (Option.isNone(found)) return found;
    return (yield* isSupported(found.value, OLDEST_CLI, env)) ? found : Option.none<string>();
  });

const status: Effect.Effect<CloudflareStatus> = Effect.gen(function* () {
  const env = yield* environment;
  if (!(yield* hasNode(env))) return { _tag: "NeedsNode" } as const;
  const executable = yield* findExecutable(env);
  if (Option.isNone(executable)) return { _tag: "NotInstalled" } as const;
  const found = yield* read(executable.value, GET_ACCOUNT, env).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Account)),
  );
  if (!found.authenticated || found.tokenValid === false) return SIGNED_OUT;
  const account = found.email ?? found.accounts[0]?.name;
  return found.tokenValid === null || account === undefined
    ? UNREACHABLE
    : ({ _tag: "Ready", account } as const);
}).pipe(Effect.orElseSucceed(() => UNREACHABLE));

const installCli = Effect.gen(function* () {
  const env = yield* environment;
  if (!(yield* hasNode(env))) return yield* Effect.fail(new Error("Install Node.js 22 or later first."));
  yield* attempt((signal) => runCommand({ file: "npm", args: INSTALL, env }, signal)).pipe(
    Effect.mapError(
      () => new Error("Couldn’t install the Cloudflare CLI. Check your connection and try again."),
    ),
  );
  if (Option.isNone(yield* findExecutable(env)))
    return yield* Effect.fail(new Error("The Cloudflare CLI couldn’t start. Update Node.js and try again."));
}).pipe(
  Effect.timeoutOrElse({
    duration: INSTALL_TIMEOUT,
    orElse: () => Effect.fail(new Error("The installation took too long.")),
  }),
  Effect.mapError(setupFailed),
);

const signIn = signInWithCode(
  Effect.gen(function* () {
    const env = yield* environment;
    return { file: yield* requireExecutable(findExecutable(env)), args: SIGN_IN, env };
  }),
  (stderr) => {
    const [, url, code] = DEVICE_CODE.exec(stderr) ?? [];
    return url === undefined || code === undefined ? undefined : { url, code };
  },
  Effect.flatMap(status, ({ _tag }) =>
    _tag === "SignedOut" ? Effect.fail(new Error("Sign-in didn’t finish. Try again.")) : Effect.void,
  ),
);

export const CloudflareLive = Layer.effect(Cloudflare)(
  Effect.map(makeCancellation, ({ cancelled, cancel }) =>
    Cloudflare.of({
      status,
      installCli: Effect.raceFirst(installCli, cancelled),
      signIn: Stream.interruptWhen(signIn, cancelled),
      cancelSetup: cancel,
    }),
  ),
);
