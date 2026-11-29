import type { Chat } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";

interface NewChatSearch {
  readonly draft?: string;
}

export const parseNewChatSearch = ({ draft }: Record<string, unknown>): NewChatSearch =>
  typeof draft === "string" ? { draft } : {};

export const newChatLink = (draft?: string) => {
  const search: NewChatSearch = draft === undefined ? {} : { draft };
  return linkOptions({ to: "/agent", search });
};

export const chatLink = ({ id }: Pick<Chat, "id">) =>
  linkOptions({ to: "/chats/$chatId", params: { chatId: id } });
