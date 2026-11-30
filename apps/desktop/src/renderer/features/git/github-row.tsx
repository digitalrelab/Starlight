import { GithubIcon } from "@hugeicons-pro/core-solid-rounded";
import type { GitHubStatus } from "@starlight/client";
import { StatusPill } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ConnectionErrorRow,
  ConnectionNote,
  ConnectionRow,
  ConnectionRowSkeleton,
  ConnectionSetupRow,
} from "#renderer/features/settings/connection-row.tsx";
import { DeviceSignInRow } from "#renderer/features/settings/device-sign-in-row.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

const connection = { icon: GithubIcon, tile: "bg-neutral text-default", name: "GitHub" };

export const GitHubRow = ({ status }: { readonly status: GitHubStatus | undefined }) => {
  const { queries, mutations } = useStarlight();
  const { data: deviceCode } = useQuery(queries.gitHubDeviceCode());
  const { mutate: cancel } = useMutation({
    ...mutations.cancelGitHubSetup(),
    meta: { failure: "Couldn’t cancel the setup" },
  });
  switch (status?._tag) {
    case undefined:
      return <ConnectionRowSkeleton {...connection} />;
    case "NotInstalled":
      return (
        <ConnectionSetupRow
          {...connection}
          setup={mutations.installGitHubCli()}
          action="Install"
          description={<ConnectionNote>Needs the GitHub CLI, which isn’t installed.</ConnectionNote>}
          progress="Installing…"
          progressNote="This can take a minute."
          onCancel={() => cancel()}
        />
      );
    case "SignedOut":
      return (
        <DeviceSignInRow
          {...connection}
          setup={mutations.signInGitHub()}
          deviceCode={deviceCode}
          onCancel={() => cancel()}
        />
      );
    case "Ready":
      return (
        <ConnectionRow
          {...connection}
          description={<span className="truncate">{status.account}</span>}
          action={<StatusPill tone="success">Connected</StatusPill>}
        />
      );
    case "Failed":
      return <ConnectionErrorRow {...connection} message={status.message} />;
  }
};
