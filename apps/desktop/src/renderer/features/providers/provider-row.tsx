import { InformationCircleIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProvider } from "@starlight/client";
import { Badge, Button, cn, Icon, Item, StatusPill, type StatusTone } from "@starlight/ui";
import { type ReactNode, useState } from "react";
import { providerAppearance } from "./provider-appearance.ts";
import { providerGuide } from "./provider-guides.ts";

const COPIED_MS = 1500;

const pills: Record<AgentProvider["status"]["_tag"], { readonly tone: StatusTone; readonly label: string }> =
  {
    Ready: { tone: "success", label: "Connected" },
    NotInstalled: { tone: "neutral", label: "Not installed" },
    SignedOut: { tone: "warning", label: "Signed out" },
    Failed: { tone: "danger", label: "Error" },
  };

const Note = ({ children }: { readonly children: ReactNode }) => (
  <Item.Description className="flex items-center gap-1.5">
    <Icon icon={InformationCircleIcon} size={14} className="shrink-0" />
    <span className="min-w-0">{children}</span>
  </Item.Description>
);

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

export const ProviderRow = ({ provider: { id, name, status } }: { readonly provider: AgentProvider }) => {
  const appearance = providerAppearance(id);
  const guide = providerGuide(id);
  const pill = pills[status._tag];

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
          {status._tag === "Ready" ? (
            <Item.Description className="flex min-w-0 items-center gap-2">
              {status.account ? <span className="truncate">{status.account}</span> : null}
              {status.plan ? <Badge>{status.plan}</Badge> : null}
            </Item.Description>
          ) : status._tag === "NotInstalled" ? (
            <Note>Not installed on this computer.</Note>
          ) : status._tag === "SignedOut" ? (
            <Note>
              Sign in by running <code className="font-mono">{guide?.signIn}</code> in a terminal.
            </Note>
          ) : (
            <Note>{status.message}</Note>
          )}
        </Item.Content>
      </Item.Main>
      {status._tag === "NotInstalled" && guide ? (
        <Button intent="secondary" render={<a href={guide.installUrl} target="_blank" rel="noreferrer" />}>
          Install
        </Button>
      ) : status._tag === "SignedOut" && guide ? (
        <CopyButton text={guide.signIn} />
      ) : (
        <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
      )}
    </Item.Root>
  );
};
