import { Brain03Icon, HelpCircleIcon } from "@hugeicons-pro/core-stroke-rounded";
import { StepLine, type StepLook } from "./step-line.tsx";

interface ActivityLook extends StepLook {
  readonly running: string;
}

export const THINKING: ActivityLook = { icon: Brain03Icon, running: "Thinking…" };
const WAITING: ActivityLook = {
  icon: HelpCircleIcon,
  color: "text-warning",
  running: "Waiting for your OK…",
};

interface Props {
  readonly waiting: boolean;
  readonly look?: ActivityLook | undefined;
}

export const Activity = ({ waiting, look = THINKING }: Props) => {
  const shown = waiting ? WAITING : look;
  return (
    <StepLine as="span" look={shown}>
      <span className="shimmer-text">{shown.running}</span>
    </StepLine>
  );
};
