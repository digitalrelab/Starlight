import { InformationCircleIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProvider, AgentProviderStatus } from "@starlight/client";
import { Badge, Button, cn, Icon, Item, Spinner, StatusPill, toasts } from "@starlight/ui";
import { useIsMutating, useMutation } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { providerAppearance } from "./provider-appearance.ts";

const COPIED_MS = 1500;

const Note = ({ children }: { readonly children: ReactNode }) => (
  <Item.Description className="flex items-center gap-1.5">
    <Icon icon={InformationCircleIcon} size={14} className="shrink-0" />
    <span className="min-w-0">{children}</span>
  </Item.Description>
);

const Description = ({ status }: { readonly status: AgentProviderStatus }) => {
  switch (status._tag) {
    case "Ready":
      return (
        <Item.Description className="flex min-w-0 items-center gap-2">
          {status.account ? <span className="truncate">{status.account}</span> : null}
          {status.plan ? <Badge>{status.plan}</Badge> : null}
        </Item.Description>
      );
    case "NotInstalled":
      return <Note>Not installed on this computer.</Note>;
    case "SignedOut":
      return (
        <Note>
          Sign in by running <code className="font-mono">{status.signInCommand}</code> in a terminal.
        </Note>
      );
    case "Failed":
      return <Note>{status.message}</Note>;
  }
};

const CopyButton = ({ text }: { readonly text: string }) => {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      intent="secondary"
      onClick={() =>
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), COPIED_MS);
        })
      }
    >
      {copied ? "Copied" : "Copy command"}
    </Button>
  );
};

const InstallButton = ({ provider }: { readonly provider: AgentProvider }) => {
  const { mutations } = useStarlight();
  const options = mutations.installAgentProvider(provider.id);
  const install = useMutation({
    ...options,
    onError: (error) =>
      toasts.add({
        title: `Couldn’t install ${provider.name}`,
        description: error.message,
        priority: "high",
      }),
  });
  const installing = useIsMutating({ mutationKey: options.mutationKey }) > 0;
  return (
    <Button intent="secondary" disabled={installing} onClick={() => install.mutate()}>
      {installing ? (
        <>
          <Spinner size={14} />
          Installing…
        </>
      ) : (
        "Install"
      )}
    </Button>
  );
};

const Action = ({ provider }: { readonly provider: AgentProvider }) => {
  const { status } = provider;
  switch (status._tag) {
    case "Ready":
      return <StatusPill tone="success">Connected</StatusPill>;
    case "NotInstalled":
      return <InstallButton provider={provider} />;
    case "SignedOut":
      return <CopyButton text={status.signInCommand} />;
    case "Failed":
      return <StatusPill tone="danger">Error</StatusPill>;
  }
};

export const ProviderRow = ({ provider }: { readonly provider: AgentProvider }) => {
  const { id, name, status } = provider;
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
          <Description status={status} />
        </Item.Content>
      </Item.Main>
      <Action provider={provider} />
    </Item.Root>
  );
};
