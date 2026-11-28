import { InformationCircleIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProvider } from "@starlight/client";
import { ActionProgress, Badge, Button, cn, Icon, Item, StatusPill } from "@starlight/ui";
import { useMutation, useMutationState, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { providerAppearance } from "./provider-appearance.ts";

const steps = {
  NotInstalled: {
    mutation: "installAgentProvider",
    action: "Install",
    progress: "Installing…",
    progressNote: "This can take a minute.",
  },
  SignedOut: {
    mutation: "signInAgentProvider",
    action: "Sign in",
    progress: "Signing in…",
    progressNote: "Continue in your browser.",
  },
  Ready: {
    mutation: "updateAgentProvider",
    action: "Update",
    progress: "Updating…",
    progressNote: null,
  },
} as const;

type Step = keyof typeof steps;

const Note = ({ className, children }: { readonly className?: string; readonly children: ReactNode }) => (
  <span className={cn("flex min-w-0 items-center gap-1.5", className)}>
    <Icon icon={InformationCircleIcon} size={14} className="shrink-0" />
    <span className="min-w-0">{children}</span>
  </span>
);

const Row = ({
  provider: { id, name, status },
  description,
  action,
}: {
  readonly provider: AgentProvider;
  readonly description: ReactNode;
  readonly action: ReactNode;
}) => {
  const appearance = providerAppearance(id);
  return (
    <Item.Root>
      <Item.Main>
        <Item.Media className={cn("size-9 justify-center rounded-lg", appearance.tile)}>
          <Icon icon={appearance.icon} size={20} />
        </Item.Media>
        <Item.Content>
          <div className="flex items-baseline gap-2">
            <Item.Title>{name}</Item.Title>
            {status._tag === "Ready" && status.version ? (
              <span className="text-sm text-subtlest tabular-nums">v{status.version}</span>
            ) : null}
          </div>
          <Item.Description className="flex min-h-5 min-w-0 items-center gap-2">
            {description}
          </Item.Description>
        </Item.Content>
      </Item.Main>
      {action}
    </Item.Root>
  );
};

const SetupRow = ({
  provider,
  step,
  description,
}: {
  readonly provider: AgentProvider;
  readonly step: Step;
  readonly description: ReactNode;
}) => {
  const { mutations } = useStarlight();
  const { mutation, action, progress, progressNote } = steps[step];
  const options = mutations[mutation](provider.id);
  const { mutate } = useMutation(options);
  const cancel = useMutation(mutations.cancelAgentProviderSetup());
  const attempt = useMutationState({
    filters: { mutationKey: options.mutationKey },
    select: ({ state }) => state,
  }).at(-1);
  const busy = attempt?.status === "pending";
  const failed = attempt?.status === "error";

  return (
    <Row
      provider={provider}
      description={
        failed ? (
          <Note className="text-danger">{attempt.error?.message}</Note>
        ) : busy && progressNote ? (
          <Note>{progressNote}</Note>
        ) : (
          description
        )
      }
      action={
        busy ? (
          <div className="flex items-center gap-1">
            <ActionProgress className="shimmer-text">{progress}</ActionProgress>
            <Button onClick={() => cancel.mutate(provider.id)}>Cancel</Button>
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

const ReadyRow = ({
  provider,
  status,
}: {
  readonly provider: AgentProvider;
  readonly status: Extract<AgentProvider["status"], { _tag: "Ready" }>;
}) => {
  const { queries } = useStarlight();
  const { data: hasUpdate } = useQuery(queries.agentProviderHasUpdate(provider.id, status.version));
  const description = (
    <>
      {status.account ? <span className="truncate">{status.account}</span> : null}
      {status.plan ? <Badge>{status.plan}</Badge> : null}
    </>
  );
  return hasUpdate ? (
    <SetupRow provider={provider} step="Ready" description={description} />
  ) : (
    <Row
      provider={provider}
      description={description}
      action={<StatusPill tone="success">Connected</StatusPill>}
    />
  );
};

export const ProviderRow = ({ provider }: { readonly provider: AgentProvider }) => {
  const { status } = provider;
  switch (status._tag) {
    case "NotInstalled":
      return (
        <SetupRow
          provider={provider}
          step={status._tag}
          description={<Note>Not installed on this computer.</Note>}
        />
      );
    case "SignedOut":
      return <SetupRow provider={provider} step={status._tag} description={<Note>Signed out.</Note>} />;
    case "Ready":
      return <ReadyRow provider={provider} status={status} />;
    case "Failed":
      return (
        <Row
          provider={provider}
          description={<Note>{status.message}</Note>}
          action={<StatusPill tone="danger">Error</StatusPill>}
        />
      );
  }
};
