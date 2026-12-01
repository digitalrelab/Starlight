import type { RenderLink } from "@starlight/markdown";
import { useIsWaiting } from "./pending-approvals.ts";
import type { Step } from "./step.ts";
import { ThoughtLine } from "./thought-line.tsx";
import { ToolLine } from "./tool-line.tsx";

interface Props {
  readonly id: string;
  readonly steps: ReadonlyArray<Step>;
  readonly active?: boolean;
  readonly anyRunning?: boolean;
  readonly renderLink: RenderLink;
  readonly className?: string;
}

export const StepTimeline = ({
  id,
  steps,
  active = false,
  anyRunning = false,
  renderLink,
  className,
}: Props) => {
  const isWaiting = useIsWaiting();
  const streamingIndex = active ? steps.length - 1 : -1;
  return (
    <ol className={className}>
      {steps.map((step, index) => (
        <li key={step._tag === "Tool" ? step.id : index} className="group/step timeline-item chat-step-text">
          {step._tag === "Tool" ? (
            <ToolLine step={step} waiting={isWaiting(step)} renderLink={renderLink} />
          ) : (
            <ThoughtLine
              id={`${id}-${index}`}
              text={step.text}
              tookMs={step.tookMs}
              streaming={index === streamingIndex}
              thinking={index === streamingIndex && !anyRunning}
              renderLink={renderLink}
            />
          )}
        </li>
      ))}
    </ol>
  );
};
