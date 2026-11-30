import type { HookCallbackMatcher } from "@anthropic-ai/claude-agent-sdk";
import { localRef } from "@starlight/contracts";
import type { FileEdit } from "@starlight/core";
import { Option, Schema } from "effect";
import { hunksOf, wholeFile } from "#adapters/hunks.ts";
import { EDIT_TOOLS } from "./actions.ts";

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

const editsOf = (result: unknown): ReadonlyArray<FileEdit> =>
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

export const makeEditLog = () => {
  const edits = new Map<string, ReadonlyArray<FileEdit>>();
  return {
    hook: {
      matcher: EDIT_TOOLS.join("|"),
      hooks: [
        async (event) => {
          if (event.hook_event_name === "PostToolUse") {
            edits.set(event.tool_use_id, editsOf(event.tool_response));
          }
          return {};
        },
      ],
    } satisfies HookCallbackMatcher,
    take: (toolUseId: string) => {
      const taken = edits.get(toolUseId) ?? [];
      edits.delete(toolUseId);
      return taken;
    },
    clear: () => edits.clear(),
  };
};

export type EditLog = ReturnType<typeof makeEditLog>;
