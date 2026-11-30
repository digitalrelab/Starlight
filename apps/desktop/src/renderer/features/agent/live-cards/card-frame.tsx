import { Button, Card, cn, Icon, type IconProps, StatusPill, type StatusPillProps } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export interface CardState {
  readonly chatId: string;
  readonly cardId: string;
  readonly problem: string | null;
}

interface RetryButtonProps {
  readonly chatId: string;
  readonly cardId: string;
}

const RetryButton = ({ chatId, cardId }: RetryButtonProps) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation({
    ...mutations.refreshLiveCard(chatId),
    meta: { failure: "Couldn’t update the card" },
  });
  return (
    <Button intent="secondary" disabled={isPending} onClick={() => mutate(cardId)}>
      Try again
    </Button>
  );
};

interface Props extends CardState {
  readonly icon: IconProps["icon"];
  readonly tile: string;
  readonly title: string;
  readonly status: StatusPillProps;
  readonly description: string;
  readonly actions: ReactNode;
}

export const CardFrame = ({
  chatId,
  cardId,
  problem,
  icon,
  tile,
  title,
  status,
  description,
  actions,
}: Props) => (
  <Card className="flex items-center gap-3 p-3">
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", tile)}>
      <Icon icon={icon} size={18} />
    </span>
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate">{title}</span>
        <span className="flex shrink-0" aria-live="polite">
          {problem === null ? (
            <StatusPill {...status} />
          ) : (
            <StatusPill tone="warning">Not updating</StatusPill>
          )}
        </span>
      </div>
      <span className="truncate text-sm text-subtle" title={problem ?? description}>
        {problem ?? description}
      </span>
    </div>
    <div className="flex shrink-0 gap-1">
      {problem === null ? actions : <RetryButton chatId={chatId} cardId={cardId} />}
    </div>
  </Card>
);
