import { Markdown, type RenderLink } from "@starlight/markdown";
import { renderCopyCodeButton } from "#renderer/features/agent/copy-code-button.tsx";
import { StepLine, StepToggle } from "#renderer/features/agent/step-line.tsx";
import { StepTimeline } from "#renderer/features/agent/step-timeline.tsx";
import { Elapsed } from "#renderer/lib/elapsed.tsx";
import { formatCount, formatDuration } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { STATUS_LOOKS, useStatusOf } from "./subagent-status.ts";
import type { Subagent } from "./subagents.ts";

const RECENT_STEPS = 3;

const EXPLANATIONS: Partial<Record<Subagent["status"], string>> = {
  failed: "It couldn’t finish. Any changes it made are still there.",
  stopped: "It was stopped before it finished. Any changes it made are still there.",
  interrupted: "It was interrupted before it finished. Any changes it made are still there.",
};

const typeLabel = (type: string) => {
  const words = reveal(type).replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

interface Props {
  readonly subagent: Subagent;
  readonly renderLink: RenderLink;
}

const Result = ({ subagent: { status, report }, renderLink }: Props) => {
  const explanation = EXPLANATIONS[status];
  if (explanation) return <p className="chat-step-text text-subtle">{explanation}</p>;
  return report === undefined ? null : (
    <Markdown
      value={report}
      renderLink={renderLink}
      renderCodeAction={renderCopyCodeButton}
      className="chat-step-text whitespace-pre-line select-text"
    />
  );
};

const StepList = ({ subagent: { id, status, steps }, renderLink }: Props) => {
  const recentStart = status === "done" ? steps.length : Math.max(0, steps.length - RECENT_STEPS);
  const folded = steps.slice(0, recentStart);
  const recent = steps.slice(recentStart);
  return (
    <>
      {folded.length > 0 ? (
        <StepToggle
          id={`${id}-steps`}
          line={
            <StepLine>{formatCount(folded.length, status === "done" ? "step" : "earlier step")}</StepLine>
          }
        >
          <StepTimeline id={`${id}-folded`} steps={folded} renderLink={renderLink} className="pt-2" />
        </StepToggle>
      ) : null}
      {recent.length > 0 ? <StepTimeline id={`${id}-recent`} steps={recent} renderLink={renderLink} /> : null}
    </>
  );
};

export const SubagentDetails = (props: Props) => {
  const { subagent } = props;
  const { type, startedAt, endedAt } = subagent;
  const status = useStatusOf()(subagent);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-subtle tabular-nums">
        {STATUS_LOOKS[status].label}
        {type ? ` · ${typeLabel(type)}` : null}
        {" · "}
        {endedAt === undefined ? <Elapsed since={startedAt} /> : formatDuration(endedAt - startedAt)}
      </p>
      <Result {...props} />
      <StepList {...props} />
    </div>
  );
};
