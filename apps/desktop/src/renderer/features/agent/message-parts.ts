import type { MessagePart } from "@starlight/client";

export const textOf = (parts: ReadonlyArray<MessagePart>) =>
  parts.flatMap((part) => (part._tag === "Text" ? [part.text] : [])).join("\n\n");

export const imagesOf = (parts: ReadonlyArray<MessagePart>) =>
  parts.flatMap((part) => (part._tag === "Image" && part.state._tag === "Ready" ? [part.state.file] : []));
