import { Brain03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { WAITING } from "./status-looks.ts";
import { StepLine, type StepLook } from "./step-line.tsx";

interface ActivityLook extends StepLook {
  readonly running: string;
}

export const THINKING: ActivityLook = { icon: Brain03Icon, running: "Thinking…" };

interface Props {
  readonly waiting?: boolean;
  readonly look?: ActivityLook | undefined;
  readonly toggles?: boolean;
}

export const Activity = ({ waiting = false, look = THINKING, toggles = false }: Props) => (
  <StepLine as="span" look={waiting ? WAITING : look} toggles={toggles}>
    {waiting ? (
      <span className="text-subtle">Waiting for your OK…</span>
    ) : (
      <span className="shimmer-text">{look.running}</span>
    )}
  </StepLine>
);
