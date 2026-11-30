import type { ChatImageType } from "@starlight/contracts";
import { Base64 } from "effect/encoding";
import type { AgentImage } from "./ports.ts";

export const toAgentImage = (mediaType: ChatImageType, content: Uint8Array): AgentImage => ({
  _tag: "Image",
  mediaType,
  data: Base64.encode(content),
});
