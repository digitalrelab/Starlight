import { cn } from "@starlight/ui";
import type { ReactNode } from "react";
import type { Look } from "./look-icon.tsx";
import { StepLine, StepToggle } from "./step-line.tsx";
import { well } from "./well.ts";

interface Props {
  readonly id: string;
  readonly look: Look;
  readonly title: string;
  readonly detail?: string | undefined;
  readonly children: ReactNode;
}

export const ContextMarker = ({ id, look, title, detail, children }: Props) => (
  <StepToggle
    id={id}
    line={
      <StepLine look={look}>
        <span className="shrink-0">{title}</span>
        {detail ? <span className="truncate text-sm text-subtlest">{detail}</span> : null}
      </StepLine>
    }
    showsArrowWhenOpen
  >
    <p className={cn(well, "mt-2 ml-step-indent px-3 py-2.5 text-subtle select-text")}>{children}</p>
  </StepToggle>
);
