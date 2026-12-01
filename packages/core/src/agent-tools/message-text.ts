import { type ChatMessage, imageLabel, labelImageReferences, type MessagePart } from "@starlight/contracts";
import { isUpdate, updateText } from "#chat-updates.ts";

type ToolPart = Extract<MessagePart, { readonly _tag: "Tool" }>;
type SubagentPart = Extract<MessagePart, { readonly _tag: "Subagent" }>;

export const senderOf = (message: ChatMessage, agent = "You") => {
  if (message.role === "user") return "User";
  return isUpdate(message) ? "Starlight" : agent;
};

const titleOf = ({ title, edits = [] }: ToolPart) => {
  if (edits.length > 0) return `Edit ${edits.map(({ path }) => path).join(", ")}`;
  if (typeof title === "string") return title;
  return title._tag === "Command" ? title.command : `${title.verb} ${title.object}`;
};

const subagentText = ({ title, status, report }: SubagentPart) => {
  const heading = `[Subagent: ${title} (${status})]`;
  return report === undefined ? heading : `${heading}\n${report}\n[End of subagent's report]`;
};

const subagentTitles = (parts: ReadonlyArray<MessagePart>) =>
  new Map(parts.flatMap((part) => (part._tag === "Subagent" ? [[part.id, part.title] as const] : [])));

const stepText = (part: ToolPart, titles: ReturnType<typeof subagentTitles>) => {
  const owner = part.startedBy && `, by subagent: ${titles.get(part.startedBy) ?? "unknown"}`;
  return `[${titleOf(part)} (${part.status})${owner ?? ""}]`;
};

export const excerptOf = (body: string, start: number, end: number) =>
  `${start > 0 ? "…" : ""}${body.slice(start, end).toWellFormed()}${end < body.length ? "…" : ""}`;

export const messageText = (parts: ReadonlyArray<MessagePart>) => {
  const titles = subagentTitles(parts);
  let images = 0;
  return parts
    .flatMap((part) => {
      switch (part._tag) {
        case "Text":
          return [labelImageReferences(part.text)];
        case "Tool":
          return part.action === "Edit" || part.action === "Command" ? [stepText(part, titles)] : [];
        case "Image":
          return part.state._tag === "Ready" ? [`[${imageLabel(images++)}]`] : [];
        case "Page":
          return part.state._tag === "Ready" ? [`[Page: ${part.title} (ID: ${part.id})]`] : [];
        case "ProcessEnded":
        case "PullRequestMerged":
          return [updateText(part)];
        case "Compaction":
          return part.status === "done" ? ["[Context compacted]"] : [];
        case "FreshContext":
          return part.status === "done" ? ["[Continued with fresh context]"] : [];
        case "Stopped":
          return ["[Stopped]"];
        case "Interrupted":
          return ["[Interrupted when Starlight closed]"];
        case "Failed":
          return [`[Failed: ${part.message}]`];
        case "Subagent":
          return [subagentText(part)];
        case "Thinking":
          return [];
      }
    })
    .join("\n\n");
};
