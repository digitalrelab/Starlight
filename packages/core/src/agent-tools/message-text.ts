import { imageLabel, type MessagePart, replaceImageReferences } from "@starlight/contracts";
import { processUpdateText } from "#process-updates.ts";

type ToolPart = Extract<MessagePart, { readonly _tag: "Tool" }>;

const titleOf = ({ title, edits = [] }: ToolPart) => {
  if (edits.length > 0) return `Edit ${edits.map(({ path }) => path).join(", ")}`;
  if (typeof title === "string") return title;
  return title._tag === "Command" ? title.command : `${title.verb} ${title.object}`;
};

export const messageText = (parts: ReadonlyArray<MessagePart>) => {
  let images = 0;
  return parts
    .flatMap((part) => {
      switch (part._tag) {
        case "Text":
          return [replaceImageReferences(part.text, (_, label) => label)];
        case "Tool":
          return part.action === "Edit" || part.action === "Command"
            ? [`[${titleOf(part)} (${part.status})]`]
            : [];
        case "Image":
          return part.state._tag === "Ready" ? [`[${imageLabel(images++)}]`] : [];
        case "Page":
          return part.state._tag === "Ready" ? [`[Page: ${part.title} (ID: ${part.id})]`] : [];
        case "ProcessEnded":
          return [processUpdateText(part)];
        case "Compaction":
          return part.status === "done" ? ["[Context compacted]"] : [];
        case "Stopped":
          return ["[Stopped]"];
        case "Failed":
          return [`[Failed: ${part.message}]`];
        case "Thinking":
        case "Subagent":
          return [];
      }
    })
    .join("\n\n");
};
