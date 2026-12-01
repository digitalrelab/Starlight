import { Popover, PopoverTrigger, useHeld } from "@starlight/ui";
import { use } from "react";
import { ChatSubagents } from "#renderer/features/agent/subagents/chat-subagents.ts";
import { SubagentPopover } from "#renderer/features/agent/subagents/subagent-popover.tsx";
import type { SubagentId } from "#renderer/features/agent/subagents/subagents.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";

export const AskedBy = ({ id }: { readonly id: SubagentId | undefined }) => {
  const found = use(ChatSubagents).subagents.find((subagent) => subagent.id === id);
  const subagent = useHeld(found, found === undefined);
  return subagent ? (
    <p className="flex gap-1 text-subtle">
      <span className="shrink-0">Asked by</span>
      <Popover>
        <PopoverTrigger className="truncate rounded-xs text-default underline decoration-(--border-color-input-hovered) underline-offset-3 focus-ring hover:decoration-current">
          {reveal(subagent.title)}
        </PopoverTrigger>
        <SubagentPopover subagent={subagent} side="top" />
      </Popover>
    </p>
  ) : null;
};
