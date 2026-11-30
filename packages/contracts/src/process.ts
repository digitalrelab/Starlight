import { Schema } from "effect";

export const AgentProcessStatus = Schema.Union([
  Schema.TaggedStruct("Running", { ports: Schema.Array(Schema.Number) }),
  Schema.TaggedStruct("Stopping", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type AgentProcessStatus = typeof AgentProcessStatus.Type;

export const AgentProcess = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  command: Schema.String,
  directory: Schema.String,
  startedAt: Schema.Number,
  status: AgentProcessStatus,
});
export type AgentProcess = typeof AgentProcess.Type;
