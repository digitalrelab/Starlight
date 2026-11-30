import type { CliStatus } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { commandTitle } from "#agent-access/action-title.ts";
import { Approvals } from "#agent-access/approvals.ts";
import { CloudflareCli, type CloudflareCommand } from "#ports.ts";
import { COMMAND_TIMEOUT, Directory, directoryFor, refused, reportOf } from "./command.ts";
import { tool, ToolFailed } from "./tool.ts";

const PLAIN = /^[\w./:@,+-][\w./:@,+=-]*$/;

const quoted = (word: string) => (PLAIN.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`);

const Input = Schema.Struct({
  command: Schema.NonEmptyArray(Schema.String.check(Schema.isPattern(/^[a-z0-9][a-z0-9-]*$/))).annotate({
    description: 'The command\'s name, like ["zones", "list"].',
  }),
  args: Schema.optionalKey(
    Schema.Array(Schema.String).annotate({
      description: 'Its values and options, like ["--name", "example.com"].',
    }),
  ),
  account: Schema.optionalKey(
    Schema.String.annotate({
      description: "The account's ID. If there are several and it's unclear which to use, ask the user.",
    }).check(Schema.isPattern(/^[0-9a-f]{32}$/)),
  ),
  directory: Directory,
  reason: Schema.NonEmptyString.annotate({
    description: "Tells the user what the command does, like “Deletes the old www DNS record.”",
  }),
});

const commandOf = ({ command, args = [], account }: typeof Input.Type): CloudflareCommand => ({
  name: command,
  args,
  env: account === undefined ? {} : { CLOUDFLARE_ACCOUNT_ID: account },
});

const commandLine = ({ name, args, env }: CloudflareCommand) =>
  [
    ...Object.entries(env).map(([variable, value]) => `${variable}=${value}`),
    ...["cloudflare", ...name, ...args].map(quoted),
  ].join(" ");

const unavailable = (status: CliStatus) =>
  new ToolFailed({
    message:
      status._tag === "Failed"
        ? status.message
        : "Cloudflare isn't set up. Ask the user to set it up in Settings › Cloudflare. Don't do it yourself.",
  });

export const makeCloudflareTools = Effect.gen(function* () {
  const approvals = yield* Approvals;
  const cloudflare = yield* CloudflareCli;

  return [
    tool(
      "cloudflare",
      "Run a Cloudflare CLI command for something the user asked you to do on Cloudflare. Never run the CLI another way, unless it needs a secret: then use run_with_secrets. Find commands with cli search, without private details, and their options with schema. Deletions need --force.",
      Input,
      (_chat, input) => Effect.succeed(commandTitle(commandLine(commandOf(input)), false)),
      (chat, input, stepId) =>
        Effect.gen(function* () {
          const directory = yield* directoryFor(chat, input.directory);
          const command = commandOf(input);
          const { isLookup, run } = yield* Effect.mapError(cloudflare.prepare(command), unavailable);
          const request = { command: commandLine(command), directory };
          const allowed = yield* approvals.request(
            chat.id,
            isLookup
              ? { _tag: "Command", ...request }
              : { _tag: "CloudflareChange", ...request, reason: input.reason },
            stepId,
          );
          if (!allowed) return yield* refused;
          return reportOf(yield* run({ directory, timeout: COMMAND_TIMEOUT }));
        }),
      "Command",
    ),
  ];
});
