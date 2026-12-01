import { cn, CornerDot, PanelCard, Popover, PopoverTrigger, rowStyle, Tooltip, useHeld } from "@starlight/ui";
import { use, useEffect, useEffectEvent } from "react";
import { LookIcon } from "#renderer/features/agent/look-icon.tsx";
import { WAITING } from "#renderer/features/agent/status-looks.ts";
import { useCurrentStep } from "#renderer/features/agent/use-current-step.ts";
import { CardReveal } from "#renderer/features/inspector/cards.tsx";
import { formatNumber } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { ChatSubagents } from "./chat-subagents.ts";
import { SubagentActivity } from "./subagent-activity.tsx";
import { SubagentPopover } from "./subagent-popover.tsx";
import { STATUS_LOOKS, useCountOf, useStatusOf } from "./subagent-status.ts";
import { SubagentTime } from "./subagent-time.tsx";
import type { Subagent } from "./subagents.ts";
import type { ShownSubagents } from "./use-shown-subagents.ts";

const subagentsPanel = definePanel("chat.subagents");

const Progress = ({ subagents }: { readonly subagents: ReadonlyArray<Subagent> }) => {
  const countOf = useCountOf(subagents);
  const waiting = countOf("waiting");
  const working = countOf("running");
  if (waiting > 0) {
    return (
      <span className={WAITING.color}>
        {formatNumber(waiting)} {waiting === 1 ? "needs" : "need"} your OK
      </span>
    );
  }
  return working > 0
    ? `${formatNumber(working)} working`
    : `${formatNumber(countOf("done"))} of ${formatNumber(subagents.length)} finished`;
};

interface RowProps {
  readonly subagent: Subagent;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

const Row = ({ subagent, open, onOpenChange }: RowProps) => {
  const status = useStatusOf()(subagent);
  const look = STATUS_LOOKS[status];
  const title = reveal(subagent.title);
  const live = status === "running" || status === "waiting";
  const waiting = useHeld(status === "waiting", !live);
  const step = useHeld(useCurrentStep(subagent.steps), !live);
  const detail = waiting ? STATUS_LOOKS.waiting.label : <SubagentActivity step={step} />;
  const fade = cn(
    "transition-[opacity,display] transition-discrete duration-150 motion-reduce:transition-none",
    !live && "hidden opacity-0",
  );
  const description = (
    <span className="line-clamp-6">
      {title}
      {live ? <span className="block">{detail}</span> : null}
    </span>
  );

  const close = useEffectEvent(() => onOpenChange(false));
  useEffect(() => () => close(), []);

  return (
    <li>
      <Popover open={open} onOpenChange={onOpenChange}>
        <Tooltip label={open ? undefined : description} onlyWhenCutOff side="left">
          <PopoverTrigger
            className={cn(
              rowStyle(live),
              "w-full items-start overflow-hidden py-1.5 text-left transition-[height,color] duration-300 focus-visible:ring-inset focus-ring motion-reduce:transition-none highlighted:bg-neutral-subtle-hovered",
              status === "done" && "text-subtle",
            )}
          >
            <LookIcon look={look} className="mt-0.5" role="img" aria-label={look.label} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{title}</span>
              <span aria-hidden={waiting} className={cn("truncate text-sm text-subtle", fade)}>
                {detail}
              </span>
            </span>
            <span className={cn("shrink-0 text-sm/5 text-subtlest tabular-nums", fade)}>
              <SubagentTime {...subagent} />
            </span>
          </PopoverTrigger>
        </Tooltip>
        <SubagentPopover subagent={subagent} side="left" />
      </Popover>
    </li>
  );
};

export const SubagentsCard = ({ subagents, openId, setOpenId }: ShownSubagents) => {
  const card = usePanel(subagentsPanel);
  const shown = subagents.length > 0;
  const held = useHeld(subagents, !shown);

  return (
    <CardReveal open={shown}>
      <PanelCard
        title="Subagents"
        aside={
          card.open ? null : (
            <span className="px-1 text-sm text-subtle tabular-nums">
              <Progress subagents={held} />
            </span>
          )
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
