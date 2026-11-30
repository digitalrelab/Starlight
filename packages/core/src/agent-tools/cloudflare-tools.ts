import type { CliStatus } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { commandTitle } from "#agent-access/action-title.ts";
import { Approvals } from "#agent-access/approvals.ts";
import { CloudflareCli, CommandRunner } from "#ports.ts";
import { COMMAND_TIMEOUT, Directory, directoryFor, refused, reportOf } from "./command.ts";
import { tool, ToolFailed } from "./tool.ts";

const PLAIN = /^[\w./:@,+-][\w./:@,+=-]*$/;

const quoted = (word: string) => (PLAIN.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`);

const commandLine = (...words: ReadonlyArray<string>) => words.map(quoted).join(" ");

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
  const commands = yield* CommandRunner;

  return [
    tool(
      "cloudflare",
      `Run one command of Cloudflare's CLI with the user's account, only when the user wants something done with Cloudflare. Use this instead of running the CLI yourself. Starlight asks the user before any command that could change something. Find commands with "cli search", without private details like names, domains or IDs, and see a command's options with "schema". Deploy directly only if the user asks. Commands that delete need --force. Never put a secret in a command: if it needs one, use run_with_secrets with ~/.local/bin/cloudflare if it exists, otherwise cloudflare. The command gets no input and has ${COMMAND_TIMEOUT} to finish.`,
      Schema.Struct({
        command: Schema.NonEmptyArray(Schema.String.check(Schema.isPattern(/^[a-z0-9][a-z0-9-]*$/))).annotate(
          {
            description:
              'The words of the command\'s name, without its values or options, like ["zones", "list"].',
          },
        ),
        arguments: Schema.optionalKey(
          Schema.Array(Schema.String).annotate({
            description: 'The command\'s values and options, like ["--name", "example.com"].',
          }),
        ),
        directory: Directory,
        reason: Schema.NonEmptyString.annotate({
          description:
            "What the command does, in one short, plain sentence, like “Deletes the old www DNS record.” The user sees it when they're asked to allow a change.",
        }),
      }),
      (_chat, input) =>
        Effect.succeed(
          commandTitle(commandLine("cloudflare", ...input.command, ...(input.arguments ?? [])), false),
        ),
      (chat, { command: name, arguments: values = [], reason, ...input }, stepId) =>
        Effect.gen(function* () {
          const directory = yield* directoryFor(chat, input.directory);
          const { executable, changes } = yield* Effect.mapError(cloudflare.inspect(name), unavailable);
          const command = commandLine("cloudflare", ...name, ...values);
          const allowed = yield* approvals.request(
            chat.id,
            changes
              ? { _tag: "CloudflareChange", command, directory, reason }
              : { _tag: "Command", command, directory },
            stepId,
          );
          if (!allowed) return yield* refused;
          const result = yield* commands.run({
            command: commandLine(executable, ...name, ...values),
            directory,
            env: {},
            timeout: COMMAND_TIMEOUT,
          });
          return reportOf(result);
        }),
      "Command",
    ),
  ];
});
