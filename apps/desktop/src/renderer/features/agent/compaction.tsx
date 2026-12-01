import { FoldVerticalIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { CompactionPart } from "@starlight/client";
import { formatShortNumber } from "#renderer/lib/format.ts";
import { Activity } from "./activity.tsx";
import { ContextMarker } from "./context-marker.tsx";
import { FAILED } from "./status-looks.ts";
import { StepLine } from "./step-line.tsx";

const LOOK = { icon: FoldVerticalIcon, running: "Compacting context…" };

interface Props {
  readonly id: string;
  readonly part: CompactionPart;
}

export const Compaction = ({ id, part: { status, tokens } }: Props) => {
  switch (status) {
    case "running":
      return <Activity look={LOOK} />;
    case "failed":
      return <StepLine look={FAILED}>Couldn’t compact context</StepLine>;
    case "done":
      return (
        <ContextMarker
          id={id}
          look={LOOK}
          title="Compacted context"
          detail={tokens && `${formatShortNumber(tokens.before)} → ${formatShortNumber(tokens.after)} tokens`}
        >
          You can still see the whole chat. The agent now works from a summary, but can look up earlier
          messages and images. This didn’t change your files.
        </ContextMarker>
      );
  }
};
