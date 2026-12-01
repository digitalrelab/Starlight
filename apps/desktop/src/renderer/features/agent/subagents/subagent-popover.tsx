import { PopoverContent, type PopoverContentProps, ScrollArea } from "@starlight/ui";
import { use } from "react";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { ChatSubagents } from "./chat-subagents.ts";
import { SubagentDetails } from "./subagent-details.tsx";
import type { Subagent } from "./subagents.ts";

interface Props extends Pick<PopoverContentProps, "side"> {
  readonly subagent: Subagent;
}

export const SubagentPopover = ({ subagent, side }: Props) => {
  const { renderLink, viewport } = use(ChatSubagents);
  const title = reveal(subagent.title);
  return (
    <PopoverContent
      side={side}
      align="start"
      boundary={viewport}
      aria-label={title}
      className="max-h-[min(28rem,var(--available-height))] w-[min(24rem,var(--available-width))] p-0"
    >
      <ScrollArea contentClassName="flex flex-col gap-0.5 p-3">
        <h2 className="wrap-anywhere">{title}</h2>
        <SubagentDetails subagent={subagent} renderLink={renderLink} />
      </ScrollArea>
    </PopoverContent>
  );
};
