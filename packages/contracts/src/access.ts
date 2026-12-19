import { Schema } from "effect";
import { McpServerId } from "./mcp.ts";
import { StartedStep } from "./step.ts";

export const AgentAccess = Schema.Literals(["read", "ask", "edit", "full"]);
export type AgentAccess = typeof AgentAccess.Type;

export const AgentCommand = Schema.TaggedStruct("Command", {
  command: Schema.String,
  directory: Schema.String,
});
export type AgentCommand = typeof AgentCommand.Type;

export const McpToolCall = Schema.TaggedStruct("McpToolCall", {
  server: McpServerId,
  tool: Schema.String,
  input: Schema.String,
});
export type McpToolCall = typeof McpToolCall.Type;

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
  secrets: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      label: Schema.String,
      detail: Schema.optionalKey(Schema.String),
      placeholder: Schema.optionalKey(Schema.String),
    }),
  ),
});
export type SecretCommand = typeof SecretCommand.Type;

export const AgentQuestion = Schema.Struct({
  question: Schema.String,
  header: Schema.String,
  options: Schema.Array(Schema.Struct({ label: Schema.String, description: Schema.String })),
  multiSelect: Schema.Boolean,
});
export type AgentQuestion = typeof AgentQuestion.Type;

export const AgentQuestions = Schema.TaggedStruct("Questions", { questions: Schema.Array(AgentQuestion) });
export type AgentQuestions = typeof AgentQuestions.Type;

/** One list of answers per question. An empty list means the user skipped that question. */
export const QuestionAnswers = Schema.Array(Schema.Array(Schema.String));
export type QuestionAnswers = typeof QuestionAnswers.Type;

export const RequestedAction = Schema.Union([AgentAction, McpToolCall, SecretCommand, AgentQuestions]);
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
  needsSecretApproval: Schema.Boolean,
  rememberedSecrets: Schema.Array(Schema.String),
});
export type Approval = typeof Approval.Type;

export const ApprovalAnswer = Schema.Literals(["allow", "allowRepeats", "deny"]);
export type ApprovalAnswer = typeof ApprovalAnswer.Type;
