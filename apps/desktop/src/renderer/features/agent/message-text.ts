import type { MessagePart } from "@starlight/client";

export const MESSAGE_TEXT = "message-text";

export const textOf = (parts: ReadonlyArray<MessagePart>) =>
  parts.flatMap((part) => (part._tag === "Text" ? [part.text] : [])).join("\n\n");
