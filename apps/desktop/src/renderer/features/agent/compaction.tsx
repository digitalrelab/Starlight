import { FoldVerticalIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { CompactionPart } from "@starlight/client";
import { cn } from "@starlight/ui";
import { Activity } from "./activity.tsx";
import { FAILED } from "./status-looks.ts";
import { StepLine, StepToggle } from "./step-line.tsx";
import { well } from "./well.ts";

const LOOK = { icon: FoldVerticalIcon, running: "Compacting context…" };

interface Props {
  readonly id: string;
  readonly status: CompactionPart["status"];
}

export const Compaction = ({ id, status }: Props) => {
  switch (status) {
    case "running":
      return <Activity look={LOOK} />;
    case "failed":
      return <StepLine look={FAILED}>Couldn’t compact context</StepLine>;
    case "done":
      return (
        <StepToggle id={id} line={<StepLine look={LOOK}>Compacted context</StepLine>} showsArrowWhenOpen>
          <p className={cn(well, "mt-2 ml-step-indent px-3 py-2.5 text-subtle select-text")}>
            You can still see the whole chat. The agent now works from a summary, but can look up earlier
            messages and images. This didn’t change your files.
          </p>
        </StepToggle>
      );
  }
};
