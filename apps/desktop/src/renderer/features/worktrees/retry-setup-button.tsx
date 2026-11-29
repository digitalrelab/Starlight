import { Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const RetrySetupButton = ({ chatId }: { readonly chatId: string }) => {
  const { mutations } = useStarlight();
  const { mutate: retry, isPending } = useMutation({
    ...mutations.retrySetup(),
    meta: { failure: "Couldn’t try again" },
  });
  return (
    <Button intent="secondary" disabled={isPending} className="self-start" onClick={() => retry(chatId)}>
      Try again
    </Button>
  );
};
