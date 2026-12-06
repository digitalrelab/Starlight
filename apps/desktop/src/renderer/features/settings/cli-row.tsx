import type { CliId, CliStatus, DeviceCode } from "@starlight/client";
import { CloudSolidIcon, GitHubIcon } from "@starlight/icons";
import { ActionProgress, Button, StatusPill } from "@starlight/ui";
import { type UseMutationOptions, useMutation, useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import {
  ConnectionErrorRow,
  ConnectionRow,
  ConnectionRowSkeleton,
  ConnectionSetupRow,
} from "./connection-row.tsx";

const NODE_URL = "https://nodejs.org/en/download";

const connections = {
  gitHub: { icon: GitHubIcon, tile: "bg-neutral text-default", name: "GitHub" },
  cloudflare: {
    icon: CloudSolidIcon,
    tile: "bg-(--text-color-accent-orange)/12 text-accent-orange",
    name: "Cloudflare",
  },
} satisfies Record<CliId, unknown>;

const openWithCode = ({ code, url }: DeviceCode) =>
  navigator.clipboard.writeText(code).finally(() => window.open(url));

interface SignInRowProps {
  readonly cli: CliId;
  readonly action: string;
  readonly message?: string;
  readonly onCancel: () => void;
}

const SignInRow = ({ cli, action, message, onCancel }: SignInRowProps) => {
  const { queries, mutations } = useStarlight();
  const { data: deviceCode } = useQuery(queries.deviceCode(cli));
  const connection = connections[cli];
  return (
    <ConnectionSetupRow
      {...connection}
      setup={mutations.signInCli(cli)}
      action={action}
      description={message}
      progress="Signing in…"
      progressNote={
        deviceCode ? (
          <>
            Enter <span className="font-mono text-default select-text">{deviceCode.code}</span> on{" "}
            {connection.name}
          </>
        ) : (
          `Getting a code from ${connection.name}`
        )
      }
      progressAction={
        deviceCode ? (
          <Button intent="secondary" onClick={() => void openWithCode(deviceCode)}>
            Copy code and open {connection.name}
          </Button>
        ) : null
      }
      onCancel={onCancel}
    />
  );
};

interface DisconnectButtonProps {
  readonly name: string;
  readonly signOut: UseMutationOptions<void>;
}

const DisconnectButton = ({ name, signOut }: DisconnectButtonProps) => {
  const { mutate, isPending } = useMutation({ ...signOut, meta: { failure: `Couldn’t disconnect ${name}` } });
  return isPending ? (
    <ActionProgress className="shimmer-text">Disconnecting…</ActionProgress>
  ) : (
    <Button intent="secondary" onClick={() => mutate()}>
      Disconnect
    </Button>
  );
};

interface CliRowProps {
  readonly cli: CliId;
  readonly status: CliStatus | undefined;
  readonly signOut?: UseMutationOptions<void>;
}

export const CliRow = ({ cli, status, signOut }: CliRowProps) => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({
    ...mutations.cancelCliSetup(cli),
    meta: { failure: "Couldn’t cancel the setup" },
  });
  const cancel = () => mutate();
  const connection = connections[cli];
  switch (status?._tag) {
    case undefined:
      return <ConnectionRowSkeleton {...connection} />;
    case "NeedsNode":
      return (
        <ConnectionRow
          {...connection}
          description={`Needs Node.js ${status.oldest} or later`}
          action={
            <Button intent="secondary" onClick={() => window.open(NODE_URL)}>
              Get Node.js
            </Button>
          }
        />
      );
    case "NotInstalled":
      return (
        <ConnectionSetupRow
          {...connection}
          setup={mutations.installCli(cli)}
          action="Install"
          description={`Needs the latest ${connection.name} CLI`}
          progress="Installing…"
          progressNote="This can take a minute"
          onCancel={cancel}
        />
      );
    case "SignedOut":
      return <SignInRow cli={cli} action="Sign in" onCancel={cancel} />;
    case "Ready":
      return (
        <ConnectionRow
          {...connection}
          description={<span className="truncate">{status.account}</span>}
          action={
            <div className="flex shrink-0 items-center gap-2">
              <StatusPill tone="success">Connected</StatusPill>
              {signOut ? <DisconnectButton name={connection.name} signOut={signOut} /> : null}
            </div>
          }
        />
      );
    case "Failed":
      return status.canSignIn ? (
        <SignInRow cli={cli} action="Sign in again" message={status.message} onCancel={cancel} />
      ) : (
        <ConnectionErrorRow {...connection} message={status.message} />
      );
  }
};
