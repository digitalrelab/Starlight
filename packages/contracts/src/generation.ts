import { Schema } from "effect";
import { FileId } from "./ids.ts";
import { McpServerId } from "./mcp.ts";
import { GeneratedMediaType } from "./media-types.ts";

export const GeneratedMediaKind = Schema.Literals(["image", "video", "audio"]);
export type GeneratedMediaKind = typeof GeneratedMediaKind.Type;

const generation = { id: Schema.String, server: McpServerId, kind: GeneratedMediaKind };

export const Generation = Schema.TaggedStruct("Generation", generation);
export type Generation = typeof Generation.Type;

export const GenerationResult = Schema.Union([
  Schema.TaggedStruct("Ready", { file: FileId, type: GeneratedMediaType }),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type GenerationResult = typeof GenerationResult.Type;

export const GenerationEnded = Schema.TaggedStruct("GenerationEnded", {
  ...generation,
  task: Schema.String,
  startedAt: Schema.Number,
  result: GenerationResult,
});
export type GenerationEnded = typeof GenerationEnded.Type;
