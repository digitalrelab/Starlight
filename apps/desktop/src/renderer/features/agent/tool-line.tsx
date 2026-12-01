import { type StepTitle, type StepVerb, sumLineTotals, type ToolPart } from "@starlight/client";
import { Markdown, type RenderLink } from "@starlight/markdown";
import { cn } from "@starlight/ui";
import { memo } from "react";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import { revealLines } from "#renderer/lib/hidden-characters.ts";
import { FAILED, WAITING } from "./status-looks.ts";
import { StepLabel, StepLine, type StepLook, StepToggle } from "./step-line.tsx";
import { StepTime } from "./step-time.tsx";
import { kindOf } from "./step.ts";
import { well } from "./well.ts";

const TENSES = {
  Check: { running: "Checking", done: "Checked" },
  Create: { running: "Creating", done: "Created" },
  Edit: { running: "Editing", done: "Edited" },
  Get: { running: "Getting", done: "Got" },
  List: { running: "Listing", done: "Listed" },
  Read: { running: "Reading", done: "Read" },
  Run: { running: "Running", done: "Ran" },
  Search: { running: "Searching", done: "Searched" },
  "Search for": { running: "Searching for", done: "Searched for" },
  Start: { running: "Starting", done: "Started" },
  Stop: { running: "Stopping", done: "Stopped" },
  Use: { running: "Using", done: "Used" },
} satisfies Record<StepVerb | "Run", object>;

const lookOf = (step: ToolPart, waiting: boolean): StepLook => {
  if (waiting) return WAITING;
  return step.status === "failed" ? FAILED : kindOf(step);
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
      {status === "failed" || status === "interrupted" ? verb : TENSES[verb][status]}
    </StepLabel>
  );
};

const Outcome = ({ step: { status, edits = [], tookMs } }: { readonly step: ToolPart }) => (
  <>
    {edits.length > 0 ? <LineCounts {...sumLineTotals(edits)} /> : null}
    {status === "failed" ? <span className="shrink-0 text-sm text-danger">Failed</span> : null}
    {status === "interrupted" ? <span className="shrink-0 text-sm text-subtle">Interrupted</span> : null}
    {status === "running" ? null : <StepTime ms={tookMs} />}
  </>
);

interface CommandLineProps extends StepProps {
  readonly title: Extract<StepTitle, { readonly _tag: "Command" }>;
}

const CommandLine = ({ step, waiting, title }: CommandLineProps) => {
  const command = revealLines(title.command);
  return (
    <StepToggle
      id={step.id}
      line={
        <StepLine look={lookOf(step, waiting)} emphasized={waiting}>
          <Verb verb="Run" step={step} waiting={waiting} />
          <span className="truncate font-mono">{command}</span>
          {title.withSecrets ? <span className="shrink-0 text-sm text-subtlest">with secrets</span> : null}
          <Outcome step={step} />
        </StepLine>
      }
    >
      <pre
        className={cn(
          well,
          "mt-2 ml-step-indent px-3 py-2.5 font-mono text-base wrap-anywhere whitespace-pre-wrap text-subtle select-text",
        )}
      >
        {command}
      </pre>
    </StepToggle>
  );
};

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
