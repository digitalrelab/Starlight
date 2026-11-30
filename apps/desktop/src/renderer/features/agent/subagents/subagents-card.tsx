import { cn, CornerDot, Icon, PanelCard, Popover, PopoverTrigger, rowStyle, useHeld } from "@starlight/ui";
import { use, useEffect, useEffectEvent } from "react";
import { FAILED, WAITING } from "#renderer/features/agent/status-looks.ts";
import { CardReveal } from "#renderer/features/inspector/cards.tsx";
import { formatNumber } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { ChatSubagents } from "./chat-subagents.ts";
import { SubagentPopover } from "./subagent-popover.tsx";
import { needsOk, STATUS_LOOKS, useCountOf, useStatusOf } from "./subagent-status.ts";
import type { Subagent, SubagentId } from "./subagents.ts";

const subagentsPanel = definePanel("chat.subagents");

interface ListProps {
  readonly subagents: ReadonlyArray<Subagent>;
}

const Progress = ({ subagents, urgent }: ListProps & { readonly urgent: boolean }) => {
  const countOf = useCountOf(subagents);
  const waiting = countOf("waiting");
  const failed = countOf("failed");
  if (urgent && waiting > 0) {
    return (
      <span className={WAITING.color}>
        {formatNumber(waiting)} {needsOk(waiting)}
      </span>
    );
  }
  if (urgent && failed > 0) return <span className={FAILED.color}>{formatNumber(failed)} failed</span>;
  return `${formatNumber(countOf("done"))} of ${formatNumber(subagents.length)} done`;
};

interface RowProps {
  readonly subagent: Subagent;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

const Row = ({ subagent, open, onOpenChange }: RowProps) => {
  const status = useStatusOf()(subagent);
  const { icon, label, color = "text-subtlest" } = STATUS_LOOKS[status];
  const title = reveal(subagent.title);

  const close = useEffectEvent(() => onOpenChange(false));
  useEffect(() => () => close(), []);

  return (
    <li>
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger
          title={`${title}\n${label}`}
          className={cn(
            rowStyle(),
            "w-full text-left focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered",
            status === "done" && "text-subtle",
          )}
        >
          <Icon icon={icon} className={color} role="img" aria-label={label} />
          <span className="truncate">{title}</span>
        </PopoverTrigger>
        <SubagentPopover subagent={subagent} side="left" />
      </Popover>
    </li>
  );
};

export interface ShownSubagents extends ListProps {
  readonly openId: SubagentId | null;
  readonly setOpenId: (update: (current: SubagentId | null) => SubagentId | null) => void;
}

export const SubagentsCard = ({ subagents, openId, setOpenId }: ShownSubagents) => {
  const card = usePanel(subagentsPanel);
  const shown = subagents.length > 0;
  const held = useHeld(subagents, !shown);

  return (
    <CardReveal open={shown}>
      <PanelCard
        title="Subagents"
        aside={
          <span className="px-1 text-xs text-subtle tabular-nums">
            <Progress subagents={held} urgent={!card.open} />
          </span>
        }
        {...card}
      >
        <ul>
          {held.map((subagent) => (
            <Row
              key={subagent.id}
              subagent={subagent}
              open={subagent.id === openId}
              onOpenChange={(open) =>
                setOpenId((current) => {
                  if (open) return subagent.id;
                  return current === subagent.id ? null : current;
                })
              }
            />
          ))}
        </ul>
      </PanelCard>
    </CardReveal>
  );
};

export const SubagentsDot = () => {
  const { subagents } = use(ChatSubagents);
  const isWaiting = useCountOf(subagents)("waiting") > 0;
  if (subagents.length === 0) return null;
  return <CornerDot className={isWaiting ? "bg-warning-bold" : "bg-brand-bold"} />;
};
