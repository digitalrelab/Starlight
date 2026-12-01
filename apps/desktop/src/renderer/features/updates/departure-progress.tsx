import type { Departure } from "@starlight/client";
import { useEffect, useState } from "react";
import { departureProgress } from "#shared/departure-text.ts";

const TICK_MS = 250;

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

interface CountdownProps extends Pick<Departure, "action"> {
  readonly leavesAt: number;
}

const Countdown = ({ action, leavesAt }: CountdownProps) => {
  const [seconds, setSeconds] = useState(() => secondsUntil(leavesAt));
  useEffect(() => {
    const timer = setInterval(() => setSeconds(secondsUntil(leavesAt)), TICK_MS);
    return () => clearInterval(timer);
  }, [leavesAt]);
  return <span className="tabular-nums">{departureProgress(action, seconds)}</span>;
};

export const DepartureProgress = ({ action, leavesAt }: Departure) =>
  leavesAt === null ? (
    departureProgress(action, null)
  ) : (
    <Countdown key={leavesAt} action={action} leavesAt={leavesAt} />
  );
