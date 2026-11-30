import { CloudIcon } from "@hugeicons-pro/core-solid-rounded";
import type { CloudflareStatus } from "@starlight/client";
import { Button, StatusPill } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ConnectionNote,
  ConnectionRow,
  ConnectionRowSkeleton,
  ConnectionSetupRow,
} from "#renderer/features/settings/connection-row.tsx";
import { DeviceSignInRow } from "#renderer/features/settings/device-sign-in-row.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

const NODE_URL = "https://nodejs.org/en/download";

const connection = {
  icon: CloudIcon,
  tile: "bg-(--text-color-accent-orange)/12 text-accent-orange",
  name: "Cloudflare",
};

export const CloudflareRow = ({ status }: { readonly status: CloudflareStatus | undefined }) => {
  const { queries, mutations } = useStarlight();
  const { data: deviceCode } = useQuery(queries.cloudflareDeviceCode());
  const { mutate: cancel } = useMutation({
    ...mutations.cancelCloudflareSetup(),
    meta: { failure: "Couldn’t cancel the setup" },
  });
  const signIn = {
    ...connection,
    setup: mutations.signInCloudflare(),
    deviceCode,
    onCancel: () => cancel(),
  };
  switch (status?._tag) {
    case undefined:
      return <ConnectionRowSkeleton {...connection} />;
    case "NeedsNode":
      return (
        <ConnectionRow
          {...connection}
          description={<ConnectionNote>Needs Node.js 22 or later.</ConnectionNote>}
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
          setup={mutations.installCloudflareCli()}
          action="Install"
          description={<ConnectionNote>Needs the latest Cloudflare CLI.</ConnectionNote>}
          progress="Installing…"
          progressNote="This can take a minute."
          onCancel={() => cancel()}
        />
      );
    case "SignedOut":
      return <DeviceSignInRow {...signIn} />;
    case "Ready":
      return (
        <ConnectionRow
          {...connection}
          description={<span className="truncate">{status.account}</span>}
          action={<StatusPill tone="success">Connected</StatusPill>}
        />
      );
    case "Failed":
      return <DeviceSignInRow {...signIn} action="Sign in again" message={status.message} />;
  }
};
