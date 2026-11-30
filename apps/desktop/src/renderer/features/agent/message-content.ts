import {
  type ChatMessage,
  entryName,
  imageLabel,
  imageReference,
  labelImageReferences,
  type LinkTarget,
  linkTargetOf,
  type MessagePart,
  splitPath,
} from "@starlight/client";
import { linksIn, replaceRanges } from "@starlight/markdown";
import { textOf } from "./message-text.ts";

const isContent = (part: MessagePart) =>
  part._tag === "Text" ? part.text.trim() !== "" : part._tag === "Image" && part.state._tag === "Ready";

export const hasContent = (parts: ReadonlyArray<MessagePart>) => parts.some(isContent);

const joinContent = (
  parts: ReadonlyArray<MessagePart>,
  formatText: (text: string) => string,
  formatImage: (index: number) => string,
) => {
  let images = 0;
  return parts
    .filter(isContent)
    .map((part) => (part._tag === "Text" ? formatText(part.text) : formatImage(images++)))
    .join("\n\n");
};

const nameOf = (target: LinkTarget) => {
  switch (target._tag) {
    case "Path":
      return splitPath(target.path).name || target.path;
    case "Entry":
      return entryName(target.ref);
    case "Chat":
      return "Chat";
  }
};

const nameLocalLinks = (text: string) =>
  replaceRanges(
    text,
    linksIn(text).flatMap(({ from, to, url, label }) => {
      const target = linkTargetOf(url);
      return target ? [{ from, to, text: label || nameOf(target) }] : [];
    }),
  );

export const plainTextOf = (parts: ReadonlyArray<MessagePart>) =>
  joinContent(parts, (text) => nameLocalLinks(labelImageReferences(text)), imageLabel);

export const sentTextOf = ({ role, parts }: Pick<ChatMessage, "role" | "parts">) =>
  role === "user"
    ? textOf(parts)
    : joinContent(parts, labelImageReferences, (index) =>
        imageReference(imageLabel(index), String(index + 1)),
      );
