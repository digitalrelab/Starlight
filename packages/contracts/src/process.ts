import { Schema } from "effect";

export const AgentProcessStatus = Schema.Union([
  Schema.TaggedStruct("Running", { ports: Schema.Array(Schema.Number) }),
  Schema.TaggedStruct("Stopping", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type AgentProcessStatus = typeof AgentProcessStatus.Type;

export const ProcessEnding = Schema.Union([
  Schema.TaggedStruct("Stopped", {}),
  Schema.TaggedStruct("Finished", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
  Schema.TaggedStruct("Interrupted", {}),
]);
export type ProcessEnding = typeof ProcessEnding.Type;

export const ProcessEnded = Schema.TaggedStruct("ProcessEnded", {
  name: Schema.String,
  ending: ProcessEnding,
});
export type ProcessEnded = typeof ProcessEnded.Type;

export const AgentProcess = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  command: Schema.String,
  directory: Schema.String,
  startedAt: Schema.Number,
  status: AgentProcessStatus,
});
export type AgentProcess = typeof AgentProcess.Type;
