import { Copy01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatMessage } from "@starlight/client";
import { IconButton, toastFailure, toasts } from "@starlight/ui";
import { copyMessage } from "./copied-message.ts";
import { portableTextOf } from "./message-content.ts";

interface Props {
  readonly chatId: string;
  readonly message: Pick<ChatMessage, "id" | "parts">;
}

export const CopyMessageButton = ({ chatId, message: { id, parts } }: Props) => {
  const copy = () => {
    if (copyMessage({ location: { chatId, messageId: id }, text: portableTextOf(parts) }))
      toasts.add({ title: "Message copied" });
    else toastFailure("Couldn’t copy the message", "Try again.");
  };
  return <IconButton size="sm" icon={Copy01Icon} label="Copy" onClick={copy} />;
};
