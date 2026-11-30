import { useNavigate } from "@tanstack/react-router";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { chatDraft } from "./chat-drafts.ts";

export const useOpenNewChat = () => {
  const navigate = useNavigate();
  return (projectId: string, text: string) => {
    const draft = text === "" ? undefined : crypto.randomUUID();
    if (draft) chatDraft(draft).text.set(text);
    void navigate(newChatLink(projectId, draft));
  };
};
