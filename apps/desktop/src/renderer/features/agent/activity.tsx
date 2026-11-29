import { Brain03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { WAITING } from "./status-looks.ts";
import { StepLine, type StepLook } from "./step-line.tsx";

interface ActivityLook extends StepLook {
  readonly running: string;
}

export const THINKING: ActivityLook = { icon: Brain03Icon, running: "Thinking…" };

interface Props {
  readonly waiting: boolean;
  readonly look?: ActivityLook | undefined;
}

export const Activity = ({ waiting, look = THINKING }: Props) =>
  waiting ? (
    <StepLine as="span" look={WAITING}>
      <span className="text-subtle">Waiting for your OK…</span>
    </StepLine>
  ) : (
    <StepLine as="span" look={look}>
      <span className="shimmer-text">{look.running}</span>
    </StepLine>
  );
