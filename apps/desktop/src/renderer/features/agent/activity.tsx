import { Brain03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { use } from "react";
import type { Look } from "./look-icon.tsx";
import { WAITING } from "./status-looks.ts";
import { StepLine } from "./step-line.tsx";
import { LiveStepTime } from "./step-time.tsx";
import { ThinkingSince } from "./thinking-since.ts";

interface ActivityLook extends Look {
  readonly running: string;
}

export const THINKING = { icon: Brain03Icon, running: "Thinking…" };

interface Props {
  readonly waiting?: boolean;
  readonly look: ActivityLook;
  readonly since?: number | null;
}

export const Activity = ({ waiting = false, look, since = null }: Props) => (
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

export const ThinkingActivity = () => <Activity look={THINKING} since={use(ThinkingSince)} />;
