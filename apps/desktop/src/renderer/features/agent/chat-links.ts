import type { Chat } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";

export interface NewChatSearch {
  readonly draft?: string;
}

export const parseNewChatSearch = ({ draft }: Record<string, unknown>): NewChatSearch =>
  typeof draft === "string" ? { draft } : {};

export const newChatLink = (projectId: string | null, draft?: string) => {
  const search: NewChatSearch = draft === undefined ? {} : { draft };
  return projectId === null
    ? linkOptions({ to: "/agent", search })
    : linkOptions({ to: "/p/$projectId/chats", params: { projectId }, search });
};

export const chatLink = ({ id }: Pick<Chat, "id">) =>
  linkOptions({ to: "/chats/$chatId", params: { chatId: id } });
