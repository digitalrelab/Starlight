import type { AgentAction } from "@starlight/contracts";
import { Option, Schema } from "effect";

export const WORKSPACE_TOOLS = ["Bash", "Read", "Edit", "Write"];

const decodeCommand = Schema.decodeUnknownOption(Schema.Struct({ command: Schema.String }));
const decodeFile = Schema.decodeUnknownOption(Schema.Struct({ file_path: Schema.String }));
const decodeEdit = Schema.decodeUnknownOption(
  Schema.Struct({ file_path: Schema.String, old_string: Schema.String, new_string: Schema.String }),
);
const decodeWrite = Schema.decodeUnknownOption(
  Schema.Struct({ file_path: Schema.String, content: Schema.String }),
);

const marked = (mark: string, text: string) =>
  text === "" ? [] : text.split("\n").map((line) => `${mark}${line}`);

export const actionOf = (name: string, input: unknown, directory: string): Option.Option<AgentAction> => {
  switch (name) {
    case "Bash":
      return Option.map(decodeCommand(input), ({ command }) => ({ _tag: "Command", command, directory }));
    case "Read":
      return Option.map(decodeFile(input), ({ file_path }) => ({ _tag: "Read", file: file_path }));
    case "Edit":
      return Option.map(decodeEdit(input), ({ file_path, old_string, new_string }) => ({
        _tag: "Edit",
        files: [file_path],
        changes: [...marked("-", old_string), ...marked("+", new_string)].join("\n"),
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
