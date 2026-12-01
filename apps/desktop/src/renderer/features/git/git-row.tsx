import type { GitStatus } from "@starlight/client";
import { StatusPill } from "@starlight/ui";
import { GitIcon } from "#renderer/features/settings/git-icon.ts";
import {
  ConnectionErrorRow,
  ConnectionRow,
  ConnectionRowSkeleton,
  ConnectionSetupRow,
} from "#renderer/features/settings/connection-row.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

const connection = { icon: GitIcon, tile: "bg-neutral text-default", name: "Git" };

export const GitRow = ({ status }: { readonly status: GitStatus | undefined }) => {
  const { mutations } = useStarlight();
  switch (status?._tag) {
    case undefined:
      return <ConnectionRowSkeleton {...connection} />;
    case "NotInstalled":
      return (
        <ConnectionSetupRow
          {...connection}
          setup={mutations.installGit()}
          action="Install"
          description="Opens Apple’s installer"
          progress="Opening…"
        />
      );
    case "Ready":
      return (
        <ConnectionRow
          {...connection}
          version={status.version}
          description={
            status.author ? (
              <span className="truncate">
                {status.author.name} · {status.author.email}
              </span>
            ) : (
              "Missing a name or email for commits"
            )
          }
          action={<StatusPill tone="success">Installed</StatusPill>}
        />
      );
    case "Failed":
      return <ConnectionErrorRow {...connection} message={status.message} />;
  }
};
