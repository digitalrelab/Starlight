import { GithubIcon } from "@hugeicons-pro/core-solid-rounded";
import type { GitHubDeviceCode, GitHubStatus } from "@starlight/client";
import { ActionProgress, Button, Item, StatusPill } from "@starlight/ui";
import { useMutation, useMutationState, useQuery } from "@tanstack/react-query";
import { ConnectionNote, ConnectionRow } from "#renderer/features/settings/connection-row.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

const identity = { icon: GithubIcon, tile: "bg-neutral text-default", name: "GitHub" };

const steps = {
  NotInstalled: {
    mutation: "installGitHub",
    action: "Install",
    progress: "Installing…",
    note: "Needs the GitHub CLI, which isn’t installed.",
    progressNote: "This can take a minute.",
  },
  SignedOut: {
    mutation: "signInGitHub",
    action: "Sign in",
    progress: "Signing in…",
    note: "Signed out.",
    progressNote: "Getting a code from GitHub.",
  },
} as const;

const openWithCode = async ({ code, url }: GitHubDeviceCode) => {
  await navigator.clipboard.writeText(code).catch(() => {});
  window.open(url, "_blank");
};

const SetupRow = ({ step }: { readonly step: keyof typeof steps }) => {
  const { queries, mutations } = useStarlight();
  const { mutation, action, progress, note, progressNote } = steps[step];
  const options = mutations[mutation]();
  const { mutate } = useMutation(options);
  const cancel = useMutation(mutations.cancelGitHubSetup());
  const { data: deviceCode } = useQuery(queries.gitHubDeviceCode());
  const attempt = useMutationState({
    filters: { mutationKey: options.mutationKey },
    select: ({ state }) => state,
  }).at(-1);
  const busy = attempt?.status === "pending";
  const failed = attempt?.status === "error";

  const description = () => {
    if (failed) return <ConnectionNote className="text-danger">{attempt.error?.message}</ConnectionNote>;
    if (!busy) return <ConnectionNote>{note}</ConnectionNote>;
    if (!deviceCode) return <ConnectionNote>{progressNote}</ConnectionNote>;
    return (
      <ConnectionNote>
        Enter <span className="font-mono text-default select-text">{deviceCode.code}</span> on GitHub.
      </ConnectionNote>
    );
  };

  return (
    <ConnectionRow
      {...identity}
      description={description()}
      action={
        busy ? (
          <div className="flex shrink-0 items-center gap-1">
            {deviceCode ? (
              <Button intent="secondary" onClick={() => void openWithCode(deviceCode)}>
                Copy code and open GitHub
              </Button>
            ) : (
              <ActionProgress className="shimmer-text">{progress}</ActionProgress>
            )}
            <Button onClick={() => cancel.mutate()}>Cancel</Button>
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

export const GitHubRow = ({ status }: { readonly status: GitHubStatus }) => {
  switch (status._tag) {
    case "NotInstalled":
    case "SignedOut":
      return <SetupRow key={status._tag} step={status._tag} />;
    case "Ready":
      return (
        <ConnectionRow
          {...identity}
          description={<Item.Description className="truncate">{status.account}</Item.Description>}
          action={<StatusPill tone="success">Connected</StatusPill>}
        />
      );
    case "Failed":
      return (
        <ConnectionRow
          {...identity}
          description={<ConnectionNote>{status.message}</ConnectionNote>}
          action={<StatusPill tone="danger">Error</StatusPill>}
        />
      );
  }
};
