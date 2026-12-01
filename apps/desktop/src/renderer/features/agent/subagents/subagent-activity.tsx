import { MarkdownPreview } from "@starlight/markdown";
import { THINKING } from "#renderer/features/agent/activity.tsx";
import { TENSES } from "#renderer/features/agent/tenses.ts";
import { useCurrentStep } from "#renderer/features/agent/use-current-step.ts";
import { revealLines } from "#renderer/lib/hidden-characters.ts";
import type { Subagent } from "./subagents.ts";

export const SubagentActivity = ({ steps }: Pick<Subagent, "steps">) => {
  const step = useCurrentStep(steps);
  if (step?._tag !== "Tool") return THINKING.running;
  const { title } = step;
  if (typeof title === "string") return <MarkdownPreview value={title} />;
  return title._tag === "Command" ? (
    <>
      {TENSES.Run.running} <span className="font-mono">{revealLines(title.command)}</span>
    </>
  ) : (
    <>
      {TENSES[title.verb].running} <MarkdownPreview value={title.object} />
    </>
  );
};
