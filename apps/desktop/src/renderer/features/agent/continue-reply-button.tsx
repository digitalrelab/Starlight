import { Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const ContinueReplyButton = ({ chatId }: { readonly chatId: string }) => {
  const { mutations } = useStarlight();
  const { mutate: continueReply, isPending } = useMutation({
    ...mutations.continueReply(),
    meta: { failure: "Couldn’t continue the reply" },
  });
  return (
    <Button
      intent="secondary"
      className="h-control-sm px-2 text-sm"
      disabled={isPending}
      onClick={() => continueReply(chatId)}
    >
      Continue
    </Button>
  );
};
