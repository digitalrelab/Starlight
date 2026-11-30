import { FoldVerticalIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { MessagePart } from "@starlight/client";
import { cn } from "@starlight/ui";
import { Activity } from "./activity.tsx";
import { FAILED } from "./status-looks.ts";
import { StepLine, StepToggle } from "./step-line.tsx";
import { well } from "./well.ts";

const COMPACTING = { icon: FoldVerticalIcon, running: "Compacting context…" };

interface Props extends Pick<Extract<MessagePart, { readonly _tag: "Compaction" }>, "status"> {
  readonly id: string;
}

export const Compaction = ({ id, status }: Props) => {
  switch (status) {
    case "running":
      return <Activity look={COMPACTING} />;
    case "failed":
      return <StepLine look={FAILED}>Couldn’t compact context</StepLine>;
    case "done":
      return (
        <StepToggle
          id={id}
          line={<StepLine look={COMPACTING}>Compacted context</StepLine>}
          showsArrowWhenOpen
        >
          <p className={cn(well, "mt-2 ml-step-indent px-3 py-2.5 text-subtle select-text")}>
            You can still see the whole chat, but the agent now works from a summary of earlier messages. This
            didn’t change your files.
          </p>
        </StepToggle>
      );
  }
};
