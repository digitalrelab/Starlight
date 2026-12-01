import type { RenderLink } from "@starlight/markdown";
import { StepLine, StepToggle } from "#renderer/features/agent/step-line.tsx";
import { formatDuration } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { SubagentDetails } from "./subagent-details.tsx";
import { STATUS_LOOKS, type SubagentStatus, useStatusOf } from "./subagent-status.ts";
import type { Subagent } from "./subagents.ts";

const LABELED: ReadonlySet<SubagentStatus> = new Set(["waiting", "stopped", "interrupted", "continued"]);

interface ItemProps {
  readonly id: string;
  readonly subagent: Subagent;
  readonly renderLink: RenderLink;
}

const Item = ({ id, subagent, renderLink }: ItemProps) => {
  const { title, startedAt, endedAt } = subagent;
  const status = useStatusOf()(subagent);
  const look = STATUS_LOOKS[status];
  const labeled = LABELED.has(status);
  return (
    <StepToggle
      id={`${id}-${subagent.id}`}
      line={
        <StepLine look={look}>
          <span className="truncate">{reveal(title)}</span>
          <span className={labeled ? "shrink-0 text-sm" : "sr-only"}>{look.label}</span>
          {labeled || endedAt === undefined ? null : (
            <span className="shrink-0 text-sm text-subtlest tabular-nums opacity-0 transition-opacity group-hover/toggle:opacity-100 group-focus-visible/toggle:opacity-100">
              {formatDuration(endedAt - startedAt)}
            </span>
          )}
        </StepLine>
      }
    >
      <div className="mt-1 ml-step-indent">
        <SubagentDetails subagent={subagent} renderLink={renderLink} />
      </div>
    </StepToggle>
  );
};

interface Props extends Omit<ItemProps, "subagent"> {
  readonly subagents: ReadonlyArray<Subagent>;
}

export const SubagentList = ({ subagents, ...props }: Props) => (
  <ul className="flex flex-col gap-2">
    {subagents.map((subagent) => (
      <li key={subagent.id}>
        <Item subagent={subagent} {...props} />
      </li>
    ))}
  </ul>
);
