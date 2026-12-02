import { isBusy } from "@starlight/client";
import { ActionProgress, Button } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { serversStop, WAITING_FOR_YOU } from "#shared/departure-text.ts";
import { DepartureProgress } from "./departure-progress.tsx";
import { askWhenToRestart } from "./restart-dialog.tsx";

export const RestartAction = () => {
  const { queries, mutations } = useStarlight();
  const { data: state } = useQuery(queries.departure());
  const restart = useMutation(mutations.restartToUpdate());
  const cancel = useMutation(mutations.cancelDeparture());
  if (!state) return null;

  const { activity, departure } = state;
  if (departure?.action === "restart") {
    return (
      <div className="flex items-center gap-1">
        <ActionProgress>
          {activity.waiting > 0 ? WAITING_FOR_YOU : <DepartureProgress {...departure} />}
        </ActionProgress>
        <Button onClick={() => cancel.mutate()}>Cancel</Button>
      </div>
    );
  }

  const busy = isBusy(activity);
  return (
    <div className="flex items-center gap-1">
      {activity.servers > 0 && !busy ? (
        <ActionProgress>{serversStop(activity.servers)}</ActionProgress>
      ) : null}
      <Button
        onClick={() => (busy ? askWhenToRestart(activity) : restart.mutate({ wait: true }))}
        disabled={restart.isPending}
      >
        Restart to update
      </Button>
    </div>
  );
};
