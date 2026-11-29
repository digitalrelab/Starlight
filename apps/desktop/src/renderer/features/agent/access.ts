import type { ChatAccess } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { defineStored, defineStoredFamily, oneOf } from "#renderer/lib/storage.ts";

export const ACCESS_LEVELS = ["read", "ask", "edit", "full"] as const satisfies ReadonlyArray<ChatAccess>;

export const ACCESS_LABELS: Record<ChatAccess, string> = {
  read: "Read only",
  ask: "Ask first",
  edit: "Edit automatically",
  full: "Full access",
};

export const defaultAccess = defineStored("agent.access", oneOf(ACCESS_LEVELS), "ask");

export const draftAccess = defineStoredFamily<ChatAccess | "default">(
  (chatId) => `chat-draft-access.${chatId}`,
  oneOf(["default", ...ACCESS_LEVELS]),
  "default",
);

export const useSetAccess = (chatId: string) => {
  const { mutations } = useStarlight();
  return useMutation({
    ...mutations.setChatAccess(chatId),
    meta: { failure: "Couldn’t change the chat’s access" },
  });
};

export const useDraftAccess = (chatId: string): ChatAccess => {
  const chosen = useStore(draftAccess(chatId));
  const fallback = useStore(defaultAccess);
  return chosen === "default" ? fallback : chosen;
};
