import { GithubIcon } from "@hugeicons-pro/core-solid-rounded";
import type { GitHubDeviceCode, GitHubStatus } from "@starlight/client";
import { Button, StatusPill } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ConnectionErrorRow,
  ConnectionNote,
  ConnectionRow,
  ConnectionRowSkeleton,
  ConnectionSetupRow,
} from "#renderer/features/settings/connection-row.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

const connection = { icon: GithubIcon, tile: "bg-neutral text-default", name: "GitHub" };

const openWithCode = ({ code, url }: GitHubDeviceCode) =>
  navigator.clipboard.writeText(code).finally(() => window.open(url));

const SignInRow = ({ onCancel }: { readonly onCancel: () => void }) => {
  const { queries, mutations } = useStarlight();
  const { data: deviceCode } = useQuery(queries.gitHubDeviceCode());
  return (
    <ConnectionSetupRow
      {...connection}
      setup={mutations.signInGitHub()}
      action="Sign in"
      description={<ConnectionNote>Signed out.</ConnectionNote>}
      progress="Signing in…"
      progressNote={
        deviceCode ? (
          <>
            Enter <span className="font-mono text-default select-text">{deviceCode.code}</span> on GitHub.
          </>
        ) : (
          "Getting a code from GitHub."
        )
      }
      progressAction={
        deviceCode ? (
          <Button intent="secondary" onClick={() => void openWithCode(deviceCode)}>
            Copy code and open GitHub
          </Button>
        ) : null
      }
      onCancel={onCancel}
    />
  );
};

export const GitHubRow = ({ status }: { readonly status: GitHubStatus | undefined }) => {
  const { mutations } = useStarlight();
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
      return <SignInRow onCancel={() => cancel()} />;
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
