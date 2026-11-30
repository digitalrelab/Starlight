import type { RenderLink } from "@starlight/markdown";
import { THINKING } from "./activity.tsx";
import { useIsWaiting } from "./pending-approvals.ts";
import { StepLine } from "./step-line.tsx";
import type { Step } from "./step.ts";
import { TextPart } from "./text-part.tsx";
import { ToolLine } from "./tool-line.tsx";

interface Props {
  readonly steps: ReadonlyArray<Step>;
  readonly active: boolean;
  readonly renderLink: RenderLink;
  readonly className?: string;
}

export const StepTimeline = ({ steps, active, renderLink, className }: Props) => {
  const isWaiting = useIsWaiting();
  return (
    <ol className={className}>
      {steps.map((step, index) => (
        <li key={step._tag === "Tool" ? step.id : index} className="timeline-item chat-step-text">
          {step._tag === "Tool" ? (
            <ToolLine step={step} waiting={isWaiting(step)} renderLink={renderLink} />
          ) : (
            <StepLine look={THINKING}>
              <div className="min-w-0 flex-1">
                <TextPart
                  text={step.text}
                  streaming={active && index === steps.length - 1}
                  renderLink={renderLink}
                  className="chat-step-text"
                />
              </div>
            </StepLine>
          )}
        </li>
      ))}
    </ol>
  );
};
