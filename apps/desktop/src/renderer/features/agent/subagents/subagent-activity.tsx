import { MarkdownPreview } from "@starlight/markdown";
import { THINKING } from "#renderer/features/agent/activity.tsx";
import type { Step } from "#renderer/features/agent/step.ts";
import { TENSES } from "#renderer/features/agent/tenses.ts";
import { revealLines } from "#renderer/lib/hidden-characters.ts";

export const SubagentActivity = ({ step }: { readonly step: Step | undefined }) => {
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
