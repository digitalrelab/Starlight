import { CloudServerIcon, GithubIcon } from "@hugeicons-pro/core-solid-rounded";
import type { CliId, CliStatus, DeviceCode } from "@starlight/client";
import { Button, StatusPill } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import {
  ConnectionErrorRow,
  ConnectionNote,
  ConnectionRow,
  ConnectionRowSkeleton,
  ConnectionSetupRow,
} from "./connection-row.tsx";

const NODE_URL = "https://nodejs.org/en/download";

const connections = {
  gitHub: { icon: GithubIcon, tile: "bg-neutral text-default", name: "GitHub" },
  cloudflare: {
    icon: CloudServerIcon,
    tile: "bg-(--text-color-accent-blue)/12 text-accent-blue",
    name: "Cloudflare",
  },
} satisfies Record<CliId, unknown>;

const openWithCode = ({ code, url }: DeviceCode) =>
  navigator.clipboard.writeText(code).finally(() => window.open(url));

interface SignInRowProps {
  readonly cli: CliId;
  readonly action: string;
  readonly message: string;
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
      description={<ConnectionNote>{message}</ConnectionNote>}
      progress="Signing in…"
      progressNote={
        deviceCode ? (
          <>
            Enter <span className="font-mono text-default select-text">{deviceCode.code}</span> on{" "}
            {connection.name}.
          </>
        ) : (
          `Getting a code from ${connection.name}.`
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

interface CliRowProps {
  readonly cli: CliId;
  readonly status: CliStatus | undefined;
}

export const CliRow = ({ cli, status }: CliRowProps) => {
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
          description={<ConnectionNote>Needs Node.js {status.oldest} or later.</ConnectionNote>}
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
          description={<ConnectionNote>Needs the latest {connection.name} CLI.</ConnectionNote>}
          progress="Installing…"
          progressNote="This can take a minute."
          onCancel={cancel}
        />
      );
    case "SignedOut":
      return <SignInRow cli={cli} action="Sign in" message="Signed out." onCancel={cancel} />;
    case "Ready":
      return (
        <ConnectionRow
          {...connection}
          description={<span className="truncate">{status.account}</span>}
          action={<StatusPill tone="success">Connected</StatusPill>}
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
