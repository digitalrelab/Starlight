import { Brain03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { WAITING } from "./status-looks.ts";
import { StepLine, type StepLook } from "./step-line.tsx";
import { LiveStepTime } from "./step-time.tsx";

interface ActivityLook extends StepLook {
  readonly running: string;
}

export const THINKING: ActivityLook = { icon: Brain03Icon, running: "Thinking…" };

interface Props {
  readonly waiting?: boolean;
  readonly look?: ActivityLook | undefined;
  readonly since?: number | null;
}

export const Activity = ({ waiting = false, look = THINKING, since = null }: Props) => (
  <StepLine look={waiting ? WAITING : look}>
    {waiting ? (
      <span className="text-subtle">Waiting for your OK…</span>
    ) : (
      <>
        <span className="shimmer-text">{look.running}</span>
        {since === null ? null : <LiveStepTime since={since} />}
      </>
    )}
  </StepLine>
);
