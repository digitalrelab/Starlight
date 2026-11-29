import { Schema } from "effect";

export const ChatAccess = Schema.Literals(["read", "ask", "edit", "full"]);
export type ChatAccess = typeof ChatAccess.Type;

export const AgentAction = Schema.Union([
  Schema.TaggedStruct("Edit", { files: Schema.Array(Schema.String), changes: Schema.String }),
  Schema.TaggedStruct("Read", { file: Schema.String }),
  Schema.TaggedStruct("Command", { command: Schema.String, directory: Schema.String }),
]);
export type AgentAction = typeof AgentAction.Type;

export const Approval = Schema.Struct({
  id: Schema.String,
  action: AgentAction,
  repeatable: Schema.Boolean,
});
export type Approval = typeof Approval.Type;

export const ApprovalAnswer = Schema.Literals(["allow", "allowForChat", "deny"]);
export type ApprovalAnswer = typeof ApprovalAnswer.Type;
