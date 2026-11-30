import { cn } from "@starlight/ui";
import type { ReactNode } from "react";
import { StepLine, type StepLook, StepToggle } from "./step-line.tsx";
import { well } from "./well.ts";

interface Props {
  readonly id: string;
  readonly look: StepLook;
  readonly title: string;
  readonly children: ReactNode;
}

export const ContextMarker = ({ id, look, title, children }: Props) => (
  <StepToggle id={id} line={<StepLine look={look}>{title}</StepLine>} showsArrowWhenOpen>
    <p className={cn(well, "mt-2 ml-step-indent px-3 py-2.5 text-subtle select-text")}>{children}</p>
  </StepToggle>
);
