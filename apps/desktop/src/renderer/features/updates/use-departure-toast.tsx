import type { DepartureAction } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { departureProgress, WAITING_FOR_OK } from "#shared/departure-text.ts";

const TOAST_ID = "departure";
const TICK_MS = 250;

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

interface CountdownProps {
  readonly action: DepartureAction;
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

export const useDepartureToast = () => {
  const { queries, mutations } = useStarlight();
  const { data: state } = useQuery(queries.departure());
  const { mutate: cancel } = useMutation(mutations.cancelDeparture());
  const action = state?.departure?.action;
  const leavesAt = state?.departure?.leavesAt ?? null;
  const waiting = (state?.activity.waiting ?? 0) > 0;

  useEffect(() => {
    if (!action || (action === "restart" && leavesAt === null)) return toasts.close(TOAST_ID);
    toasts.add({
      id: TOAST_ID,
      timeout: 0,
      title:
        leavesAt === null ? (
          departureProgress(action, null)
        ) : (
          <Countdown key={leavesAt} action={action} leavesAt={leavesAt} />
        ),
      description: leavesAt === null && waiting ? WAITING_FOR_OK : undefined,
      actionProps: { children: "Cancel", onClick: () => cancel() },
    });
  }, [action, leavesAt, waiting, cancel]);
};
