import { type StepTitle, sumLineTotals, type ToolPart } from "@starlight/client";
import { Markdown, type RenderLink } from "@starlight/markdown";
import { cn } from "@starlight/ui";
import { memo } from "react";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import { revealLines } from "#renderer/lib/hidden-characters.ts";
import { CommandText } from "./command-text.tsx";
import type { Look } from "./look-icon.tsx";
import { FAILED_STEP, WAITING } from "./status-looks.ts";
import { StepLabel, StepLine, StepToggle } from "./step-line.tsx";
import { StepTime } from "./step-time.tsx";
import { kindOf } from "./step.ts";
import { TENSES } from "./tenses.ts";
import { well } from "./well.ts";

const LABELS: Partial<Record<ToolPart["status"], string>> = {
  declined: "Declined",
  stopped: "Stopped",
  interrupted: "Interrupted",
};

const lookOf = (step: ToolPart, waiting: boolean): Look => {
  if (waiting) return WAITING;
  return step.status === "failed" ? FAILED_STEP : kindOf(step);
};

interface StepProps {
  readonly step: ToolPart;
  readonly waiting: boolean;
}

interface VerbProps extends StepProps {
  readonly verb: keyof typeof TENSES;
}

const Verb = ({ verb, step: { status }, waiting }: VerbProps) => {
  if (waiting) return <span className="shrink-0">{verb}</span>;
  return (
    <StepLabel running={status === "running"}>
      {status === "running" || status === "done" ? TENSES[verb][status] : verb}
    </StepLabel>
  );
};

const Outcome = ({ step: { status, edits = [], tookMs } }: { readonly step: ToolPart }) => (
  <>
    <LineCounts {...sumLineTotals(edits)} />
    {status === "failed" ? <span className="sr-only">Failed</span> : null}
    {LABELS[status] ? <span className="shrink-0 text-sm text-subtle">{LABELS[status]}</span> : null}
    {status === "running" ? null : <StepTime ms={tookMs} />}
  </>
);

interface CommandLineProps extends StepProps {
  readonly title: Extract<StepTitle, { readonly _tag: "Command" }>;
}

const CommandLine = ({ step, waiting, title }: CommandLineProps) => (
  <StepToggle
    id={step.id}
    line={
      <StepLine look={lookOf(step, waiting)} emphasized={waiting}>
        <Verb verb="Run" step={step} waiting={waiting} />
        <span className="truncate font-mono">{revealLines(title.command)}</span>
        {title.withSecrets ? <span className="shrink-0 text-sm text-subtlest">with secrets</span> : null}
        <Outcome step={step} />
      </StepLine>
    }
  >
    <div className={cn(well, "mt-2 ml-step-indent text-subtle")}>
      <CommandText command={title.command} />
    </div>
  </StepToggle>
);

interface Props extends StepProps {
  readonly renderLink: RenderLink;
}

export const ToolLine = memo(({ step, waiting, renderLink }: Props) => {
  const { title } = step;
  if (typeof title !== "string" && title._tag === "Command") {
    return <CommandLine step={step} waiting={waiting} title={title} />;
  }
  return (
    <StepLine look={lookOf(step, waiting)} emphasized={waiting}>
      {typeof title === "string" ? (
        <Markdown value={title} renderLink={renderLink} className="min-w-0" />
      ) : (
        <>
          <Verb verb={title.verb} step={step} waiting={waiting} />
          <Markdown value={title.object} renderLink={renderLink} className="single-line-markdown" />
        </>
      )}
      <Outcome step={step} />
    </StepLine>
  );
});
