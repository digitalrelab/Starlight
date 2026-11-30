import { json } from "#renderer/lib/storage.ts";

const TEXT = "text/plain";
const MESSAGE = "application/x-starlight-message";

export interface MessageLocation {
  readonly chatId: string;
  readonly messageId: string;
}

export interface CopiedMessage {
  readonly location: MessageLocation;
  readonly text: string;
}

const locationCodec = json((value): MessageLocation | undefined => {
  if (typeof value !== "object" || value === null) return undefined;
  const { chatId, messageId } = value as Record<string, unknown>;
  return typeof chatId === "string" && typeof messageId === "string" ? { chatId, messageId } : undefined;
});

export const copyMessage = ({ location, text }: CopiedMessage) => {
  let copied = false;
  const write = (event: ClipboardEvent) => {
    if (!event.clipboardData) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    event.clipboardData.setData(TEXT, text);
    event.clipboardData.setData(MESSAGE, locationCodec.encode(location));
    copied = true;
  };
  window.addEventListener("copy", write, { capture: true });
  document.execCommand("copy");
  window.removeEventListener("copy", write, { capture: true });
  if (!copied) throw new Error("Try again.");
};

export const copiedMessageIn = (data: DataTransfer): CopiedMessage | undefined => {
  const location = locationCodec.decode(data.getData(MESSAGE));
  return location && { location, text: data.getData(TEXT) };
};
