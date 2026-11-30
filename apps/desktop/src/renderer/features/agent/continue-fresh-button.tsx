import { Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly chatId: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export const ContinueFreshButton = ({ chatId, className = "", children }: Props) => {
  const { mutations } = useStarlight();
  const { mutate: continueFresh, isPending } = useMutation({
    ...mutations.continueFresh(),
    meta: { failure: "Couldn’t continue with fresh context" },
  });
  return (
    <Button
      intent="secondary"
      disabled={isPending}
      className={className}
      onClick={() => continueFresh(chatId)}
    >
      {children}
    </Button>
  );
};
