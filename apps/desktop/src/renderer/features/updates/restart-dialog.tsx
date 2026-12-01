import { Clock01Icon, RefreshDotIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type Activity, NO_ACTIVITY } from "@starlight/client";
import { createStore, useStore } from "@starlight/store";
import { ChoiceDialog } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { departureDetail, departureTitle } from "#shared/departure-text.ts";

const asked = createStore<Activity | null>(null);

export const askWhenToRestart = (activity: Activity) => asked.set(activity);

export const RestartDialog = () => {
  const { mutations } = useStarlight();
  const { mutate: restart } = useMutation(mutations.restartToUpdate());
  const activity = useStore(asked);
  const shown = activity ?? NO_ACTIVITY;

  return (
    <ChoiceDialog
      open={activity !== null}
      onOpenChange={() => asked.set(null)}
      title={departureTitle(shown)}
      message={departureDetail(shown, "restart")}
      choices={[
        { label: "Restart when done", icon: Clock01Icon, onChoose: () => restart({ wait: true }) },
        { label: "Restart now", icon: RefreshDotIcon, onChoose: () => restart({ wait: false }) },
      ]}
    />
  );
};
