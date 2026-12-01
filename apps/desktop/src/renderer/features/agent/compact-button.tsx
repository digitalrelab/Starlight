import { Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const CompactButton = ({ chatId }: { readonly chatId: string }) => {
  const { mutations } = useStarlight();
  const { mutate: compact, isPending } = useMutation({
    ...mutations.compactChat(),
    meta: { failure: "Couldn’t compact context" },
  });
  return (
    <Button intent="secondary" disabled={isPending} onClick={() => compact(chatId)}>
      Compact
    </Button>
  );
};
