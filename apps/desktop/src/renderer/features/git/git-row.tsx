import { GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { GitStatus } from "@starlight/client";
import { Button, Item, StatusPill } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { ConnectionNote, ConnectionRow } from "#renderer/features/settings/connection-row.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

const identity = { icon: GitBranchIcon, tile: "bg-neutral text-default", name: "Git" };

const InstallRow = () => {
  const { mutations } = useStarlight();
  const install = useMutation(mutations.installGit());
  return (
    <ConnectionRow
      {...identity}
      description={
        install.error ? (
          <ConnectionNote className="text-danger">{install.error.message}</ConnectionNote>
        ) : (
          <ConnectionNote>
            {install.isSuccess
              ? "Finish in the macOS installer, then come back here."
              : "Not installed on this computer."}
          </ConnectionNote>
        )
      }
      action={
        <Button intent="secondary" disabled={install.isPending} onClick={() => install.mutate()}>
          {install.error ? "Try again" : "Install"}
        </Button>
      }
    />
  );
};

export const GitRow = ({ status }: { readonly status: GitStatus }) => {
  switch (status._tag) {
    case "NotInstalled":
      return <InstallRow />;
    case "Ready": {
      const author = [status.name, status.email].filter((part) => part !== null).join(" · ");
      return (
        <ConnectionRow
          {...identity}
          version={status.version}
          description={
            status.name !== null && status.email !== null ? (
              <Item.Description className="truncate">{author}</Item.Description>
            ) : (
              <ConnectionNote>
                {status.name === null && status.email === null
                  ? "No name or email set for commits."
                  : `${author} · No ${status.name === null ? "name" : "email"} set for commits.`}
              </ConnectionNote>
            )
          }
          action={<StatusPill tone="success">Installed</StatusPill>}
        />
      );
    }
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
