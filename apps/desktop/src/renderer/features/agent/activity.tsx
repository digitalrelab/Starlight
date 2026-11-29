import { StepIcon, type StepLook, THINKING, WAITING } from "./step-icon.tsx";

interface RunningLook extends StepLook {
  readonly running: string;
}

const THINKING_NOW: RunningLook = { ...THINKING, running: "Thinking…" };
const WAITING_NOW: RunningLook = { ...WAITING, running: "Waiting for your OK…" };

interface Props {
  readonly waiting: boolean;
  readonly look?: RunningLook | undefined;
}

export const Activity = ({ waiting, look = THINKING_NOW }: Props) => {
  const shown = waiting ? WAITING_NOW : look;
  return (
    <span className="flex w-fit gap-2 chat-text">
      <StepIcon look={shown} />
      <span className="shimmer-text">{shown.running}</span>
    </span>
  );
};
