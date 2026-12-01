import { Icon, type IconProps, InfoIcon } from "@starlight/icons";
import { ActionProgress, Button, cn, Item, Skeleton, StatusPill } from "@starlight/ui";
import {
  type MutationKey,
  useMutation,
  type UseMutationOptions,
  useMutationState,
} from "@tanstack/react-query";
import type { ReactNode } from "react";

interface Connection {
  readonly icon: IconProps["icon"];
  readonly tile: string;
  readonly name: string;
  readonly version?: string | undefined;
}

interface RowProps extends Connection {
  readonly description?: ReactNode;
  readonly action?: ReactNode;
}

interface SetupRowProps extends Connection {
  readonly setup: UseMutationOptions<void> & { readonly mutationKey: MutationKey };
  readonly description?: ReactNode;
  readonly action: string;
  readonly progress: string;
  readonly progressNote?: ReactNode;
  readonly progressAction?: ReactNode;
  readonly onCancel?: () => void;
}

export const ConnectionNote = ({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) => (
  <span className={cn("flex min-w-0 items-center gap-1.5", className)}>
    <Icon icon={InfoIcon} size={14} className="shrink-0" />
    <span className="min-w-0">{children}</span>
  </span>
);

export const ConnectionRow = ({ icon, tile, name, version, description, action }: RowProps) => (
  <Item.Root>
    <Item.Main>
      <Item.Media className={cn("size-9 justify-center rounded-lg", tile)}>
        <Icon icon={icon} size={20} />
      </Item.Media>
      <Item.Content>
        <div className="flex items-baseline gap-2">
          <Item.Title>{name}</Item.Title>
          {version ? <span className="text-sm text-subtlest tabular-nums">v{version}</span> : null}
        </div>
        {description ? (
          <Item.Description className="flex min-h-5 items-center gap-2">{description}</Item.Description>
        ) : null}
      </Item.Content>
    </Item.Main>
    {action}
  </Item.Root>
);

export const ConnectionErrorRow = ({ message, ...connection }: Connection & { readonly message: string }) => (
  <ConnectionRow
    {...connection}
    description={<ConnectionNote>{message}</ConnectionNote>}
    action={<StatusPill tone="danger">Error</StatusPill>}
  />
);

export const ConnectionSetupRow = ({
  setup,
  description,
  action,
  progress,
  progressNote,
  progressAction,
  onCancel,
  ...connection
}: SetupRowProps) => {
  const { mutate } = useMutation(setup);
  const attempt = useMutationState({
    filters: { mutationKey: setup.mutationKey },
    select: ({ state }) => state,
  }).at(-1);
  const busy = attempt?.status === "pending";
  const failed = attempt?.status === "error";

  return (
    <ConnectionRow
      {...connection}
      description={
        failed ? (
          <ConnectionNote className="text-danger">{attempt.error?.message}</ConnectionNote>
        ) : busy && progressNote ? (
          <ConnectionNote>{progressNote}</ConnectionNote>
        ) : (
          description
        )
      }
      action={
        busy ? (
          <div className="flex shrink-0 items-center gap-1">
            {progressAction ?? <ActionProgress className="shimmer-text">{progress}</ActionProgress>}
            {onCancel ? <Button onClick={onCancel}>Cancel</Button> : null}
          </div>
        ) : (
          <Button intent="secondary" onClick={() => mutate()}>
            {failed ? "Try again" : action}
          </Button>
        )
      }
    />
  );
};

export const ConnectionRowSkeleton = (connection: Connection) => (
  <ConnectionRow {...connection} description={<Skeleton className="h-2.5 w-32" />} />
);
