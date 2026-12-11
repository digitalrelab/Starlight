import { CallToolResultSchema, type ContentBlock, type Tool } from "@modelcontextprotocol/sdk/types.js";
import type { McpContent, McpTool, McpToolResult } from "@starlight/core";
import { Option } from "effect";
import type { Jobs } from "./jobs.ts";

const BINARY = "application/octet-stream";

const contentOf = (block: ContentBlock): McpContent => {
  switch (block.type) {
    case "text":
      return { _tag: "Text", text: block.text };
    case "image":
    case "audio":
      return { _tag: "Media", mediaType: block.mimeType, data: block.data };
    case "resource_link":
      return {
        _tag: "Link",
        url: block.uri,
        name: block.title ?? block.name,
        mediaType: Option.fromNullishOr(block.mimeType),
      };
    case "resource": {
      const { resource } = block;
      return "text" in resource
        ? { _tag: "Text", text: resource.text }
        : { _tag: "Media", mediaType: resource.mimeType ?? BINARY, data: resource.blob };
    }
  }
};

export const resultOf = (raw: unknown, jobs: Jobs): McpToolResult => {
  const parsed = CallToolResultSchema.safeParse(raw);
  if (!parsed.success)
    return { content: [{ _tag: "Text", text: JSON.stringify(raw) }], failed: false, jobs: [] };
  const { content, structuredContent, isError } = parsed.data;
  const structured =
    content.length === 0 && structuredContent !== undefined
      ? [{ _tag: "Text" as const, text: JSON.stringify(structuredContent) }]
      : [];
  return {
    content: [...content.map(contentOf), ...structured],
    failed: isError === true,
    jobs: isError === true ? [] : jobs.started(structuredContent),
  };
};

export const toolOf = ({ name, title, description, inputSchema, annotations }: Tool): McpTool => ({
  name,
  description: description ?? title ?? "",
  parameters: inputSchema,
  readOnly: annotations?.readOnlyHint === true,
});
