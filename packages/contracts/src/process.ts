import { Schema } from "effect";

export const ProcessKind = Schema.Literals(["server", "task"]);
export type ProcessKind = typeof ProcessKind.Type;

export const AgentProcessStatus = Schema.Union([
  Schema.TaggedStruct("Running", { ports: Schema.Array(Schema.Number) }),
  Schema.TaggedStruct("Stopping", {}),
  Schema.TaggedStruct("Stopped", { by: Schema.Literals(["User", "Agent"]) }),
  Schema.TaggedStruct("Finished", {}),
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
  id: Schema.String,
  kind: ProcessKind,
  name: Schema.String,
  startedAt: Schema.Number,
  ending: ProcessEnding,
});
export type ProcessEnded = typeof ProcessEnded.Type;

export const ProcessOutput = Schema.Struct({
  command: Schema.String,
  directory: Schema.String,
  text: Schema.String,
  live: Schema.Boolean,
});
export type ProcessOutput = typeof ProcessOutput.Type;

export const ProcessPage = Schema.Struct({ port: Schema.Number, path: Schema.String });
export type ProcessPage = typeof ProcessPage.Type;

export const AgentProcess = Schema.Struct({
  id: Schema.String,
  kind: ProcessKind,
  name: Schema.String,
  command: Schema.String,
  directory: Schema.String,
  startedAt: Schema.Number,
  status: AgentProcessStatus,
  pages: Schema.Array(ProcessPage),
  dismissed: Schema.Boolean,
});
export type AgentProcess = typeof AgentProcess.Type;
