import type { RenderLink } from "@starlight/markdown";
import { StepLine, StepToggle } from "#renderer/features/agent/step-line.tsx";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { SubagentDetails } from "./subagent-details.tsx";
import { STATUS_LOOKS, type SubagentStatus, useStatusOf } from "./subagent-status.ts";
import { SubagentTime } from "./subagent-time.tsx";
import type { Subagent } from "./subagents.ts";

const LABELED: ReadonlySet<SubagentStatus> = new Set([
  "waiting",
  "background",
  "stopped",
  "interrupted",
  "continued",
]);

interface ItemProps {
  readonly id: string;
  readonly subagent: Subagent;
  readonly renderLink: RenderLink;
}

const Item = ({ id, subagent, renderLink }: ItemProps) => {
  const status = useStatusOf()(subagent);
  const look = STATUS_LOOKS[status];
  return (
    <StepToggle
      id={`${id}-${subagent.id}`}
      line={
        <StepLine look={look}>
          <span className="truncate">{reveal(subagent.title)}</span>
          <span className={LABELED.has(status) ? "shrink-0 text-sm" : "sr-only"}>{look.label}</span>
          <SubagentTime
            subagent={subagent}
            className="opacity-0 transition-opacity group-hover/toggle:opacity-100 group-focus-visible/toggle:opacity-100 group-data-[panel-open]/toggle:opacity-100"
          />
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
