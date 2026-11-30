import type { DeviceCode } from "@starlight/client";
import { Button } from "@starlight/ui";
import type { ComponentProps } from "react";
import { ConnectionNote, ConnectionSetupRow } from "./connection-row.tsx";

type SetupRowProps = ComponentProps<typeof ConnectionSetupRow>;

interface Props extends Pick<SetupRowProps, "icon" | "tile" | "name" | "setup"> {
  readonly deviceCode: DeviceCode | null | undefined;
  readonly action?: string;
  readonly message?: string;
  readonly onCancel: () => void;
}

const openWithCode = ({ code, url }: DeviceCode) =>
  navigator.clipboard.writeText(code).finally(() => window.open(url));

export const DeviceSignInRow = ({
  name,
  deviceCode,
  action = "Sign in",
  message = "Signed out.",
  ...row
}: Props) => (
  <ConnectionSetupRow
    {...row}
    name={name}
    action={action}
    description={<ConnectionNote>{message}</ConnectionNote>}
    progress="Signing in…"
    progressNote={
      deviceCode ? (
        <>
          Enter <span className="font-mono text-default select-text">{deviceCode.code}</span> on {name}.
        </>
      ) : (
        `Getting a code from ${name}.`
      )
    }
    progressAction={
      deviceCode ? (
        <Button intent="secondary" onClick={() => void openWithCode(deviceCode)}>
          Copy code and open {name}
        </Button>
      ) : null
    }
  />
);
