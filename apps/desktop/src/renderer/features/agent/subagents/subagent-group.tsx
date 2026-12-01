import { ArrowMoveDownRightIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { RenderLink } from "@starlight/markdown";
import { cn } from "@starlight/ui";
import { FAILED, WAITING } from "#renderer/features/agent/status-looks.ts";
import { StepLine, StepToggle } from "#renderer/features/agent/step-line.tsx";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { SubagentDetails } from "./subagent-details.tsx";
import { needsOk, STATUS_LOOKS, useCountOf, useStatusOf } from "./subagent-status.ts";
import type { Subagent } from "./subagents.ts";

const LOOK = { icon: ArrowMoveDownRightIcon };

const UNFINISHED = ["failed", "stopped", "interrupted"] as const;

interface SummaryProps {
  readonly subagents: ReadonlyArray<Subagent>;
}

const Summary = ({ subagents }: SummaryProps) => {
  const countOf = useCountOf(subagents);
  const waiting = countOf("waiting");
  const working = countOf("running");
  const unfinished = UNFINISHED.map((status) => ({ status, count: countOf(status) })).filter(
    ({ count }) => count > 0,
  );
  if (waiting > 0) {
    return (
      <StepLine look={WAITING}>
        {formatCount(waiting, "subagent")} {needsOk(waiting)}
      </StepLine>
    );
  }
  return (
    <StepLine look={LOOK}>
      {working > 0 ? (
        <span className="shimmer-text">{formatCount(working, "subagent")} working…</span>
      ) : (
        <>
          <span>{formatCount(subagents.length, "subagent")}</span>
          {unfinished.map(({ status, count }) => (
            <span key={status} className={cn("text-sm", status === "failed" && FAILED.color)}>
              {formatNumber(count)} {status}
            </span>
          ))}
        </>
      )}
    </StepLine>
  );
};

interface ItemProps {
  readonly subagent: Subagent;
  readonly renderLink: RenderLink;
}

const Item = ({ subagent, renderLink }: ItemProps) => {
  const look = STATUS_LOOKS[useStatusOf()(subagent)];
  return (
    <StepToggle
      id={subagent.id}
      line={
        <StepLine look={look}>
          <span className="truncate">{reveal(subagent.title)}</span>
          <span className="sr-only">{look.label}</span>
        </StepLine>
      }
    >
      <div className="mt-1 ml-step-indent">
        <SubagentDetails subagent={subagent} renderLink={renderLink} />
      </div>
    </StepToggle>
  );
};

interface Props extends SummaryProps {
  readonly id: string;
  readonly renderLink: RenderLink;
}

export const SubagentGroup = ({ id, subagents, renderLink }: Props) => {
  const [first] = subagents;
  if (first && subagents.length === 1 && first.status !== "running") {
    return <Item subagent={first} renderLink={renderLink} />;
  }
  return (
    <StepToggle id={id} showsArrowWhenOpen line={<Summary subagents={subagents} />}>
      <ul className="mt-2 ml-step-indent flex flex-col gap-2">
        {subagents.map((subagent) => (
          <li key={subagent.id}>
            <Item subagent={subagent} renderLink={renderLink} />
          </li>
        ))}
      </ul>
    </StepToggle>
  );
};
