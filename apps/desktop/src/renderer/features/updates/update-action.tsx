import type { Update } from "@starlight/client";
import { ActionProgress, Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { RestartAction } from "./restart-action.tsx";

export const UpdateAction = ({ update }: { readonly update: Update }) => {
  const { mutations } = useStarlight();
  const download = useMutation(mutations.downloadUpdate());

  switch (update.status) {
    case "available":
      return (
        <Button onClick={() => download.mutate()} disabled={download.isPending}>
          {update.failure ? "Try again" : "Download update"}
        </Button>
      );
    case "downloading":
      return <ActionProgress>Downloading… {Math.round(update.progress * 100)}%</ActionProgress>;
    case "ready":
      return <RestartAction />;
  }
};
