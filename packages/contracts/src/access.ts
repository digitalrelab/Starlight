import { Schema } from "effect";

export const AgentAccess = Schema.Literals(["read", "ask", "edit", "full"]);
export type AgentAccess = typeof AgentAccess.Type;

export const AgentAction = Schema.Union([
  Schema.TaggedStruct("Edit", { files: Schema.Array(Schema.String), changes: Schema.String }),
  Schema.TaggedStruct("Read", { file: Schema.String }),
  Schema.TaggedStruct("Command", { command: Schema.String, directory: Schema.String }),
]);
export type AgentAction = typeof AgentAction.Type;

export const AgentActionKind = Schema.Literals(["Edit", "Read", "Command"]);

export const Approval = Schema.Struct({
  id: Schema.String,
  action: AgentAction,
  automatic: Schema.Boolean,
});
export type Approval = typeof Approval.Type;

export const ApprovalAnswer = Schema.Literals(["allow", "allowRepeats", "deny"]);
export type ApprovalAnswer = typeof ApprovalAnswer.Type;
