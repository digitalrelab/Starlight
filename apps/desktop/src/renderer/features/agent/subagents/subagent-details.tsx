import { Markdown, type RenderLink } from "@starlight/markdown";
import { renderCopyCodeButton } from "#renderer/features/agent/copy-code-button.tsx";
import { StepLine, StepToggle } from "#renderer/features/agent/step-line.tsx";
import { StepTimeline } from "#renderer/features/agent/step-timeline.tsx";
import { formatCount } from "#renderer/lib/format.ts";
import type { Subagent } from "./subagents.ts";

const RECENT_STEPS = 3;

const explanationOf = ({ status, report, steps }: Subagent) => {
  switch (status) {
    case "running":
    case "continued":
      return steps.length === 0 ? "No steps yet." : undefined;
    case "done":
      return report === undefined ? "It finished without a report." : undefined;
    case "failed":
      return "It couldn’t finish. Any changes it made are still there.";
    case "stopped":
      return "It was stopped before it finished. Any changes it made are still there.";
    case "interrupted":
      return "It was interrupted before it finished. Any changes it made are still there.";
  }
};

interface Props {
  readonly subagent: Subagent;
  readonly renderLink: RenderLink;
}

const Result = ({ subagent, renderLink }: Props) => {
  const { report } = subagent;
  const explanation = explanationOf(subagent);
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

export const SubagentDetails = (props: Props) => (
  <div className="flex flex-col gap-2">
    <Result {...props} />
    <StepList {...props} />
  </div>
);
