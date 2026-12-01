import type { ChatMessage, Draft } from "@starlight/client";
import { useState } from "react";
import { useStableItems } from "#renderer/lib/use-stable-items.ts";
import { isSubagent, isSubagentActivity, nestSteps, type SubagentId } from "./subagents.ts";

export const useShownSubagents = (messages: ReadonlyArray<ChatMessage>, draft: Draft | null) => {
  const [openId, setOpenId] = useState<SubagentId | null>(null);
  const draftHasSubagents = draft?.parts.some(({ _tag }) => _tag === "Subagent") ?? false;
  const reply =
    draftHasSubagents || openId === null
      ? draft
      : messages.findLast(({ parts }) =>
          parts.some((part) => part._tag === "Subagent" && part.id === openId),
        );
  const activity = useStableItems(reply?.parts.filter(isSubagentActivity) ?? []);
  return { subagents: nestSteps(activity).filter(isSubagent), openId, setOpenId };
};

export type ShownSubagents = ReturnType<typeof useShownSubagents>;
