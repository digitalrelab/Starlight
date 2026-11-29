import type { AgentProvider } from "@starlight/client";
import { Badge, StatusPill } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  ConnectionErrorRow,
  ConnectionNote,
  ConnectionRow,
  ConnectionSetupRow,
} from "#renderer/features/settings/connection-row.tsx";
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

const connectionOf = ({ id, name, status }: AgentProvider) => {
  const { icon, tile } = providerAppearance(id);
  return { icon, tile, name, version: status._tag === "Ready" ? status.version : undefined };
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
  const { mutation, ...labels } = steps[step];
  const cancel = useMutation({
    ...mutations.cancelAgentProviderSetup(),
    meta: { failure: "Couldn’t cancel the setup" },
  });
  return (
    <ConnectionSetupRow
      {...connectionOf(provider)}
      {...labels}
      setup={mutations[mutation](provider.id)}
      description={description}
      onCancel={() => cancel.mutate(provider.id)}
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
    <ConnectionRow
      {...connectionOf(provider)}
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
          description={<ConnectionNote>Not installed on this computer.</ConnectionNote>}
        />
      );
    case "SignedOut":
      return (
        <SetupRow
          provider={provider}
          step={status._tag}
          description={<ConnectionNote>Signed out.</ConnectionNote>}
        />
      );
    case "Ready":
      return <ReadyRow provider={provider} status={status} />;
    case "Failed":
      return <ConnectionErrorRow {...connectionOf(provider)} message={status.message} />;
  }
};
