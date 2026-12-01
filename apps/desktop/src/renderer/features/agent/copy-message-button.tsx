import type { ChatMessage } from "@starlight/client";
import { CopyButton } from "@starlight/ui";
import { copyMessage } from "#renderer/features/messages/copied-message.ts";
import { portableTextOf } from "./message-content.ts";

interface Props {
  readonly chatId: string;
  readonly message: Pick<ChatMessage, "id" | "parts">;
}

export const CopyMessageButton = ({ chatId, message: { id, parts } }: Props) => (
  <CopyButton
    size="sm"
    failure="Couldn’t copy the message"
    copy={async () => copyMessage({ location: { chatId, messageId: id }, text: portableTextOf(parts) })}
  />
);
