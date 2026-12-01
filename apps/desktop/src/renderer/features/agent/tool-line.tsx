import { type StepTitle, sumLineTotals, type ToolPart } from "@starlight/client";
import { Markdown, MarkdownPreview, type RenderLink } from "@starlight/markdown";
import { cn } from "@starlight/ui";
import { memo, type ReactNode } from "react";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import { revealLines } from "#renderer/lib/hidden-characters.ts";
import { CommandText } from "./command-text.tsx";
import type { Look } from "./look-icon.tsx";
import { FAILED_STEP, WAITING } from "./status-looks.ts";
import { StepError } from "./step-error.tsx";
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

interface PanelProps {
  readonly error: string | undefined;
  readonly children?: ReactNode;
}

const Panel = ({ error, children }: PanelProps) => (
  <div className={cn(well, "mt-2 ml-step-indent text-subtle")}>
    {children}
    {error === undefined ? null : (
      <div className="not-first:border-t not-first:border-default">
        <StepError error={error} />
      </div>
    )}
  </div>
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
    <Panel error={step.error}>
      <CommandText command={title.command} />
    </Panel>
  </StepToggle>
);

interface Props extends StepProps {
  readonly renderLink: RenderLink;
}

export const ToolLine = memo(({ step, waiting, renderLink }: Props) => {
  const { title, error } = step;
  if (typeof title !== "string" && title._tag === "Command") {
    return <CommandLine step={step} waiting={waiting} title={title} />;
  }
  const text = typeof title === "string" ? title : title.object;
  const line = (
    <StepLine look={lookOf(step, waiting)} emphasized={waiting}>
      {typeof title === "string" ? null : <Verb verb={title.verb} step={step} waiting={waiting} />}
      {error === undefined ? (
        <Markdown
          value={text}
          renderLink={renderLink}
          className={typeof title === "string" ? "min-w-0" : "single-line-markdown"}
        />
      ) : (
        <MarkdownPreview value={text} className="truncate" />
      )}
      <Outcome step={step} />
    </StepLine>
  );
  return error === undefined ? (
    line
  ) : (
    <StepToggle id={step.id} line={line}>
      <Panel error={error} />
    </StepToggle>
  );
});
