import type { AgentContent, AgentImage } from "@starlight/core";

export const dataUrlOf = ({ mediaType, data }: AgentImage) => `data:${mediaType};base64,${data}`;

export const inputOf = (item: AgentContent) =>
  item._tag === "Text"
    ? { type: "text", text: item.text, text_elements: [] }
    : { type: "image", url: dataUrlOf(item) };
