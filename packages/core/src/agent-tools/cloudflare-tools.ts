import type { CliStatus } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { commandTitle } from "#agent-access/action-title.ts";
import { Approvals } from "#agent-access/approvals.ts";
import { CloudflareCli, type CloudflareCommand } from "#ports.ts";
import { COMMAND_TIMEOUT, Directory, directoryFor, refused, reportOf } from "./command.ts";
import { tool, ToolFailed } from "./tool.ts";

const PLAIN = /^[\w./:@,+-][\w./:@,+=-]*$/;

const quoted = (word: string) => (PLAIN.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`);

interface Input {
  readonly command: ReadonlyArray<string>;
  readonly args?: ReadonlyArray<string>;
  readonly account?: string;
}

const commandOf = ({ command, args = [], account }: Input): CloudflareCommand => ({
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
        : "Cloudflare isn't set up. Ask the user to set it up in Settings › Cloudflare. Don't install its CLI, sign in or use a temporary account yourself.",
  });

export const makeCloudflareTools = Effect.gen(function* () {
  const approvals = yield* Approvals;
  const cloudflare = yield* CloudflareCli;

  return [
    tool(
      "cloudflare",
      `Run one command of Cloudflare's CLI with the user's account. Use this only when the user wants something done with Cloudflare, and don't run the CLI yourself. Starlight always asks the user about commands that aren't known lookups. Find commands with "cli search", without names, domains, IDs or other private details, and see their options with "schema". Deploy directly only if the user asks. Commands that delete need --force. Never put a secret in a command: if it needs one, use run_with_secrets with ~/.local/bin/cloudflare if it exists, otherwise cloudflare. The command gets no input and has ${COMMAND_TIMEOUT} to finish.`,
      Schema.Struct({
        command: Schema.NonEmptyArray(Schema.String.check(Schema.isPattern(/^[a-z0-9][a-z0-9-]*$/))).annotate(
          {
            description:
              'The words of the command\'s name, without its values or options, like ["zones", "list"].',
          },
        ),
        args: Schema.optionalKey(
          Schema.Array(Schema.String).annotate({
            description: 'The command\'s values and options, like ["--name", "example.com"].',
          }),
        ),
        account: Schema.optionalKey(
          Schema.String.annotate({
            description:
              "The ID of the account to use, from accounts list. If the user has several and it's unclear which one to use, ask. Leave it out if they have only one or the command doesn't need one.",
          }).check(Schema.isPattern(/^[0-9a-f]{32}$/)),
        ),
        directory: Directory,
        reason: Schema.NonEmptyString.annotate({
          description:
            "What the command does, in one short, plain sentence, like “Deletes the old www DNS record.” The user sees it when they're asked to allow a change.",
        }),
      }),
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
