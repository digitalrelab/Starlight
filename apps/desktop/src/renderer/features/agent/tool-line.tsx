import type { StepTitle, StepVerb } from "@starlight/client";
import { Markdown, type RenderLink } from "@starlight/markdown";
import { cn, Collapsible } from "@starlight/ui";
import { memo } from "react";
import { revealLines } from "#renderer/lib/hidden-characters.ts";
import { well } from "./approvals/well.ts";
import { totalsOf } from "./edited-files-in.ts";
import { LineCounts } from "./line-counts.tsx";
import { FAILED, WAITING } from "./status-looks.ts";
import { StepLine, type StepLook } from "./step-line.tsx";
import { kindOf, type ToolStep } from "./step.ts";
import { useTranscriptPanel } from "./use-transcript-panel.ts";

const TENSES = {
  Check: { running: "Checking", done: "Checked" },
  Edit: { running: "Editing", done: "Edited" },
  List: { running: "Listing", done: "Listed" },
  Read: { running: "Reading", done: "Read" },
  Run: { running: "Running", done: "Ran" },
  Search: { running: "Searching", done: "Searched" },
  "Search for": { running: "Searching for", done: "Searched for" },
  Use: { running: "Using", done: "Used" },
} satisfies Record<StepVerb | "Run", object>;

const lookOf = (step: ToolStep, waiting: boolean): StepLook => {
  if (waiting) return WAITING;
  return step.status === "failed" ? FAILED : kindOf(step);
};

interface StepProps {
  readonly step: ToolStep;
  readonly waiting: boolean;
}

interface VerbProps extends StepProps {
  readonly verb: keyof typeof TENSES;
}

const Verb = ({ verb, step: { status }, waiting }: VerbProps) => {
  if (waiting) return <span className="shrink-0">{verb}</span>;
  return (
    <span className={cn("shrink-0", status === "running" ? "shimmer-text" : "text-subtlest")}>
      {status === "failed" ? verb : TENSES[verb][status]}
    </span>
  );
};

const Outcome = ({ step: { status, edits = [] } }: { readonly step: ToolStep }) => (
  <>
    {edits.length > 0 ? <LineCounts {...totalsOf(edits)} /> : null}
    {status === "failed" ? <span className="shrink-0 text-sm text-danger">Failed</span> : null}
  </>
);

interface CommandLineProps extends StepProps {
  readonly title: Extract<StepTitle, { readonly _tag: "Command" }>;
}

const CommandLine = ({ step, waiting, title }: CommandLineProps) => {
  const panel = useTranscriptPanel(step.id);
  const command = revealLines(title.command);
  return (
    <Collapsible.Root {...panel}>
      <Collapsible.Trigger className="group/toggle block max-w-full rounded-md text-left select-none focus-ring">
        <StepLine as="span" look={lookOf(step, waiting)} toggles emphasized={waiting}>
          <Verb verb="Run" step={step} waiting={waiting} />
          <span className="truncate font-mono">{command}</span>
          {title.withSecrets ? <span className="shrink-0 text-sm text-subtlest">with secrets</span> : null}
          <Outcome step={step} />
        </StepLine>
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <pre
          className={cn(
            well,
            "mt-2 ml-6 px-3 py-2.5 font-mono wrap-anywhere whitespace-pre-wrap text-subtle select-text",
          )}
        >
          {command}
        </pre>
      </Collapsible.Panel>
    </Collapsible.Root>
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
          <Markdown value={title.object} renderLink={renderLink} className="single-line" />
        </>
      )}
      <Outcome step={step} />
    </StepLine>
  );
});
