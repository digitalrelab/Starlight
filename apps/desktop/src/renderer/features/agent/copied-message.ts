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

const toLocation = (value: unknown): MessageLocation | null => {
  if (typeof value !== "object" || value === null) return null;
  const { chatId, messageId } = value as Record<string, unknown>;
  return typeof chatId === "string" && typeof messageId === "string" ? { chatId, messageId } : null;
};

const parseLocation = (json: string) => {
  try {
    return toLocation(JSON.parse(json));
  } catch {
    return null;
  }
};

export const copyMessage = ({ location, text }: CopiedMessage) => {
  let copied = false;
  const write = (event: ClipboardEvent) => {
    if (!event.clipboardData) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    event.clipboardData.setData(TEXT, text);
    event.clipboardData.setData(MESSAGE, JSON.stringify(location));
    copied = true;
  };
  window.addEventListener("copy", write, { capture: true });
  document.execCommand("copy");
  window.removeEventListener("copy", write, { capture: true });
  return copied;
};

export const copiedMessageIn = (data: DataTransfer): CopiedMessage | null => {
  const location = parseLocation(data.getData(MESSAGE));
  return location && { location, text: data.getData(TEXT) };
};
