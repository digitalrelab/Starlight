import type { McpServerId, McpServerStatus } from "@starlight/client";
import { VideoSolidIcon } from "@starlight/icons";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import {
  ConnectedActions,
  ConnectionErrorRow,
  ConnectionRow,
  ConnectionRowSkeleton,
  ConnectionSetupRow,
} from "./connection-row.tsx";

const connections = {
  runway: { icon: VideoSolidIcon, tile: "bg-neutral text-default", name: "Runway" },
} satisfies Record<McpServerId, unknown>;

interface ConnectRowProps {
  readonly server: McpServerId;
  readonly action: string;
  readonly message?: string;
}

const ConnectRow = ({ server, action, message }: ConnectRowProps) => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({
    ...mutations.cancelMcpServerSignIn(server),
    meta: { failure: "Couldn’t cancel the sign-in" },
  });
  return (
    <ConnectionSetupRow
      {...connections[server]}
      setup={mutations.signInToMcpServer(server)}
      action={action}
      description={message}
      progress="Connecting…"
      progressNote="Continue in your browser"
      onCancel={() => mutate()}
    />
  );
};

interface McpServerRowProps {
  readonly server: McpServerId;
  readonly status: McpServerStatus | undefined;
}

export const McpServerRow = ({ server, status }: McpServerRowProps) => {
  const { mutations } = useStarlight();
  const connection = connections[server];
  switch (status?._tag) {
    case undefined:
      return <ConnectionRowSkeleton {...connection} />;
    case "SignedOut":
      return <ConnectRow server={server} action="Connect" />;
    case "Ready":
      return (
        <ConnectionRow
          {...connection}
          action={<ConnectedActions name={connection.name} signOut={mutations.signOutOfMcpServer(server)} />}
        />
      );
    case "Failed":
      return status.canSignIn ? (
        <ConnectRow server={server} action="Connect again" message={status.message} />
      ) : (
        <ConnectionErrorRow {...connection} message={status.message} />
      );
  }
};
