import { InformationCircleIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProvider } from "@starlight/client";
import { ActionProgress, Badge, Button, cn, Icon, Item, StatusPill } from "@starlight/ui";
import { useMutation, useMutationState } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { providerAppearance } from "./provider-appearance.ts";

const steps = {
  NotInstalled: {
    mutation: "installAgentProvider",
    action: "Install",
    progress: "Installing…",
    note: "Not installed on this computer.",
    progressNote: "This can take a minute.",
  },
  SignedOut: {
    mutation: "signInAgentProvider",
    action: "Sign in",
    progress: "Signing in…",
    note: "Signed out.",
    progressNote: "Continue in your browser.",
  },
} as const;

type Step = keyof typeof steps;

const Note = ({ className, children }: { readonly className?: string; readonly children: ReactNode }) => (
  <Item.Description className={cn("flex items-center gap-1.5", className)}>
    <Icon icon={InformationCircleIcon} size={14} className="shrink-0" />
    <span className="min-w-0">{children}</span>
  </Item.Description>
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
          {description}
        </Item.Content>
      </Item.Main>
      {action}
    </Item.Root>
  );
};

const SetupRow = ({ provider, step }: { readonly provider: AgentProvider; readonly step: Step }) => {
  const { mutations } = useStarlight();
  const { mutation, action, progress, note, progressNote } = steps[step];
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
        ) : (
          <Note>{busy ? progressNote : note}</Note>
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

export const ProviderRow = ({ provider }: { readonly provider: AgentProvider }) => {
  const { status } = provider;
  switch (status._tag) {
    case "NotInstalled":
    case "SignedOut":
      return <SetupRow provider={provider} step={status._tag} />;
    case "Ready":
      return (
        <Row
          provider={provider}
          description={
            <Item.Description className="flex min-w-0 items-center gap-2">
              {status.account ? <span className="truncate">{status.account}</span> : null}
              {status.plan ? <Badge>{status.plan}</Badge> : null}
            </Item.Description>
          }
          action={<StatusPill tone="success">Connected</StatusPill>}
        />
      );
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
