import { type AgentAction, type AgentCommand, localRef } from "@starlight/contracts";
import type { FileEdit, WebLookup } from "@starlight/core";
import { Option, Schema } from "effect";
import { hunksOf, marked, wholeFile } from "#adapters/hunks.ts";

export const WORKSPACE_TOOLS = ["Bash", "Read", "Edit", "Write"];
const TOOL_SEARCH = "ToolSearch";
const WEB_SEARCH = "WebSearch";
const START_SUBAGENT = "Agent";
export const SEARCH_TOOLS = [TOOL_SEARCH, WEB_SEARCH];
export const STEPLESS_TOOLS = [TOOL_SEARCH, START_SUBAGENT];

const decodeCommand = Schema.decodeUnknownOption(Schema.Struct({ command: Schema.String }));
const staysSandboxed = Schema.is(
  Schema.Struct({ dangerouslyDisableSandbox: Schema.optionalKey(Schema.Literal(false)) }),
);
const decodeSearch = Schema.decodeUnknownOption(Schema.Struct({ query: Schema.String }));
const decodeFile = Schema.decodeUnknownOption(Schema.Struct({ file_path: Schema.String }));
const decodeEdit = Schema.decodeUnknownOption(
  Schema.Struct({
    file_path: Schema.String,
    old_string: Schema.String,
    new_string: Schema.String,
    replace_all: Schema.optionalKey(Schema.Boolean),
  }),
);
const decodeWrite = Schema.decodeUnknownOption(
  Schema.Struct({ file_path: Schema.String, content: Schema.String }),
);

const decodeEditResult = Schema.decodeUnknownOption(
  Schema.Struct({
    type: Schema.optionalKey(Schema.String),
    filePath: Schema.String,
    content: Schema.optionalKey(Schema.String),
    originalFile: Schema.NullOr(Schema.String),
    structuredPatch: Schema.Array(Schema.Struct({ lines: Schema.Array(Schema.String) })),
    staged: Schema.optionalKey(Schema.Boolean),
  }),
);

export const editsOf = (result: unknown): ReadonlyArray<FileEdit> =>
  Option.match(decodeEditResult(result), {
    onNone: () => [],
    onSome: ({ type, filePath, content, originalFile, structuredPatch, staged }) => {
      if (staged || content === originalFile) return [];
      const hunks =
        type === "create" && content !== undefined
          ? wholeFile("+", content)
          : hunksOf(structuredPatch.map(({ lines }) => lines));
      return [{ ref: localRef(filePath), hunks }];
    },
  });

export const webLookupOf = (name: string, input: unknown): Option.Option<WebLookup> =>
  name === WEB_SEARCH
    ? Option.map(decodeSearch(input), ({ query }) => ({ _tag: "Search", queries: [query] }))
    : Option.none();

export const actionOf = (
  name: string,
  input: unknown,
  directory: string | undefined,
): Option.Option<AgentAction> => {
  switch (name) {
    case "Bash":
      return directory === undefined
        ? Option.none()
        : Option.map(decodeCommand(input), ({ command }) => ({ _tag: "Command", command, directory }));
    case "Read":
      return Option.map(decodeFile(input), ({ file_path }) => ({ _tag: "Read", file: file_path }));
    case "Edit":
      return Option.map(decodeEdit(input), ({ file_path, old_string, new_string, replace_all }) => ({
        _tag: "Edit",
        files: [file_path],
        changes: [
          ...(replace_all ? ["Every match in the file:"] : []),
          ...marked("-", old_string),
          ...marked("+", new_string),
        ].join("\n"),
      }));
    case "Write":
      return Option.map(decodeWrite(input), ({ file_path, content }) => ({
        _tag: "Edit",
        files: [file_path],
        changes: marked("+", content).join("\n"),
      }));
    default:
      return Option.none();
  }
};

export const sandboxedCommandOf = (
  name: string,
  input: unknown,
  directory: string,
): Option.Option<AgentCommand> =>
  Option.filter(
    actionOf(name, input, directory),
    (action): action is AgentCommand => action._tag === "Command" && staysSandboxed(input),
  );
