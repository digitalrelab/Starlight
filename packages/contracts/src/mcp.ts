import { Schema } from "effect";

export const McpServerId = Schema.Literals(["runway"]);
export type McpServerId = typeof McpServerId.Type;

export const MCP_SERVERS = McpServerId.literals;

export const McpServerStatus = Schema.Union([
  Schema.TaggedStruct("Ready", {}),
  Schema.TaggedStruct("SignedOut", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String, canSignIn: Schema.Boolean }),
]);
export type McpServerStatus = typeof McpServerStatus.Type;
