import { FoldVerticalIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { CompactionPart } from "@starlight/client";
import { Activity } from "./activity.tsx";
import { ContextMarker } from "./context-marker.tsx";
import { FAILED } from "./status-looks.ts";
import { StepLine } from "./step-line.tsx";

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
        <ContextMarker id={id} look={LOOK} title="Compacted context">
          You can still see the whole chat. The agent now works from a summary, but can look up earlier
          messages and images. This didn’t change your files.
        </ContextMarker>
      );
  }
};
