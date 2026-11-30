import type { DepartureAction } from "@starlight/client";
import { toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

const TOAST_ID = "departure";
const TICK_MS = 250;

const VERBS: Record<DepartureAction, string> = { restart: "Restarting", quit: "Quitting" };

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

interface CountdownProps {
  readonly verb: string;
  readonly leavesAt: number;
}

const Countdown = ({ verb, leavesAt }: CountdownProps) => {
  const [seconds, setSeconds] = useState(() => secondsUntil(leavesAt));
  useEffect(() => {
    const timer = setInterval(() => setSeconds(secondsUntil(leavesAt)), TICK_MS);
    return () => clearInterval(timer);
  }, [leavesAt]);
  return <span className="tabular-nums">{seconds > 0 ? `${verb} in ${seconds}s` : `${verb}…`}</span>;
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
    const verb = VERBS[action];
    toasts.add({
      id: TOAST_ID,
      timeout: 0,
      title:
        leavesAt === null ? (
          `${verb} when done`
        ) : (
          <Countdown key={leavesAt} verb={verb} leavesAt={leavesAt} />
        ),
      description: leavesAt === null && waiting ? "Waiting for your answer" : undefined,
      actionProps: { children: "Cancel", onClick: () => cancel() },
    });
  }, [action, leavesAt, waiting, cancel]);
};
