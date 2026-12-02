import { Schema } from "effect";
import { StartedStep } from "./step.ts";

export const AgentAccess = Schema.Literals(["read", "ask", "edit", "full"]);
export type AgentAccess = typeof AgentAccess.Type;

export const AgentCommand = Schema.TaggedStruct("Command", {
  command: Schema.String,
  directory: Schema.String,
});
export type AgentCommand = typeof AgentCommand.Type;

export const AgentAction = Schema.Union([
  Schema.TaggedStruct("Edit", { files: Schema.Array(Schema.String), changes: Schema.String }),
  Schema.TaggedStruct("Read", { file: Schema.String }),
  AgentCommand,
]);
export type AgentAction = typeof AgentAction.Type;

export const AgentActionKind = Schema.Literals(["Edit", "Read", "Command", "Web"]);
export type AgentActionKind = typeof AgentActionKind.Type;

export const SecretCommand = Schema.TaggedStruct("SecretCommand", {
  command: Schema.String,
  directory: Schema.String,
  reason: Schema.String,
  secrets: Schema.Array(Schema.Struct({ name: Schema.String, label: Schema.String })),
});
export type SecretCommand = typeof SecretCommand.Type;

export const RequestedAction = Schema.Union([AgentAction, SecretCommand]);
export type RequestedAction = typeof RequestedAction.Type;

const SecretValue = Schema.Redacted(Schema.NonEmptyString);

export const SecretValues = Schema.Array(SecretValue);
export type SecretValues = typeof SecretValues.Type;

export const ProvidedSecrets = Schema.Array(Schema.NullOr(SecretValue));
export type ProvidedSecrets = typeof ProvidedSecrets.Type;

export const Approval = Schema.Struct({
  id: Schema.String,
  step: Schema.NullOr(StartedStep),
  action: RequestedAction,
  automatic: Schema.Boolean,
  rememberedSecrets: Schema.Array(Schema.String),
});
export type Approval = typeof Approval.Type;

export const ApprovalAnswer = Schema.Literals(["allow", "allowRepeats", "deny"]);
export type ApprovalAnswer = typeof ApprovalAnswer.Type;
