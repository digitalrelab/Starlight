import { toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { WAITING_FOR_YOU } from "#shared/departure-text.ts";
import { DepartureProgress } from "./departure-progress.tsx";

const TOAST_ID = "departure";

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
      title: <DepartureProgress action={action} leavesAt={leavesAt} />,
      description: leavesAt === null && waiting ? WAITING_FOR_YOU : undefined,
      actionProps: { children: "Cancel", onClick: () => cancel() },
    });
  }, [action, leavesAt, waiting, cancel]);
};
