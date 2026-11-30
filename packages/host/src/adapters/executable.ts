import { access, constants } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { Effect, Option } from "effect";
import { type Environment, output } from "./command.ts";

export const HOME_BIN = ".local/bin";

export const isExecutable = (path: string) =>
  Effect.tryPromise(() => access(path, constants.X_OK)).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );

const readFromLoginShell = (command: string) =>
  output(process.env["SHELL"] ?? "/bin/zsh", ["-ilc", command]).pipe(
    Effect.map((stdout) => Option.fromNullishOr(stdout.split("\n").at(-1)).pipe(Option.filter(isAbsolute))),
    Effect.orElseSucceed(() => Option.none<string>()),
  );

export const findInLoginShell = (name: string) => readFromLoginShell(`command -v ${name}`);

export const loginEnv = Effect.map(readFromLoginShell("printenv PATH"), (path): Environment =>
  Option.isSome(path) ? { PATH: `${path.value}:${join(homedir(), HOME_BIN)}` } : {},
);

export const requireExecutable = (findExecutable: Effect.Effect<Option.Option<string>>) =>
  Effect.flatMap(
    findExecutable,
    Option.match({
      onNone: () => Effect.fail(new Error("Install it first.")),
      onSome: Effect.succeed,
    }),
  );

export const orFind = (next: Effect.Effect<Option.Option<string>>) =>
  Effect.flatMap((found: Option.Option<string>) => (Option.isSome(found) ? Effect.succeed(found) : next));

export const findInstalled = (name: string, homeLocations: ReadonlyArray<string>) =>
  Effect.findFirst(
    [
      ...homeLocations.map((location) => join(homedir(), location)),
      `/opt/homebrew/bin/${name}`,
      `/usr/local/bin/${name}`,
    ],
    isExecutable,
  );

export const findCommand = (name: string, homeLocations: ReadonlyArray<string>) =>
  findInstalled(name, homeLocations).pipe(orFind(findInLoginShell(name)));
