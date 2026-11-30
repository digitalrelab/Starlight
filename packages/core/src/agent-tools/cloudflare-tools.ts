import type { CliStatus } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { commandTitle } from "#agent-access/action-title.ts";
import { Approvals } from "#agent-access/approvals.ts";
import { CloudflareCli } from "#ports.ts";
import { COMMAND_TIMEOUT, Directory, directoryFor, refused, reportOf } from "./command.ts";
import { tool, ToolFailed } from "./tool.ts";

const ACCOUNT = "CLOUDFLARE_ACCOUNT_ID";

const PLAIN = /^[\w./:@,+-][\w./:@,+=-]*$/;

const quoted = (word: string) => (PLAIN.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`);

const Input = Schema.Struct({
  args: Schema.Array(Schema.String).annotate({
    description: 'The command and its options, like ["zones", "list", "--name", "example.com"].',
  }),
  account: Schema.optionalKey(
    Schema.String.annotate({
      description: "The account's ID. If there are several and it's unclear which to use, ask the user.",
    }).check(Schema.isPattern(/^[0-9a-f]{32}$/)),
  ),
  directory: Directory,
});

const commandLine = ({ args, account }: typeof Input.Type) =>
  [...(account === undefined ? [] : [`${ACCOUNT}=${account}`]), ...["cloudflare", ...args].map(quoted)].join(
    " ",
  );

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
      "Run a Cloudflare CLI command for something the user asked you to do on Cloudflare. Never run the CLI another way, unless it needs a secret: then use run_with_secrets. Find commands with cli search, without private details, and their options with schema. Deletions need --force. If the login lacks a permission, tell the user that running cloudflare auth login --force in their terminal grants them all.",
      Input,
      (_chat, input) => Effect.succeed(commandTitle(commandLine(input), false)),
      (chat, input, stepId) =>
        Effect.gen(function* () {
          const { args, account } = input;
          const directory = yield* directoryFor(chat, input.directory);
          const run = yield* Effect.mapError(cloudflare.connect, unavailable);
          const command = commandLine(input);
          if (!(yield* approvals.request(chat.id, { _tag: "Command", command, directory }, stepId)))
            return yield* refused;
          const env = account === undefined ? {} : { [ACCOUNT]: account };
          return reportOf(yield* run({ args, env, directory, timeout: COMMAND_TIMEOUT }));
        }),
      "Command",
    ),
  ];
});
