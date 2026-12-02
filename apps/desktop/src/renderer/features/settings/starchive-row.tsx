import type { StarchiveAccount, StarchiveStatus } from "@starlight/client";
import { LogOutIcon } from "@starlight/icons";
import { ActionProgress, ActionsMenu, Avatar, Menu, StatusPill } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import {
  ConnectionErrorRow,
  ConnectionRow,
  ConnectionRowSkeleton,
  ConnectionSetupRow,
} from "./connection-row.tsx";
import { StarchiveIcon } from "./starchive-icon.ts";

const connection = { icon: StarchiveIcon, tile: "bg-brand-subtlest text-brand", name: "Starchive" };

const SignInRow = ({ action, message }: { readonly action: string; readonly message?: string }) => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({
    ...mutations.cancelStarchiveSignIn(),
    meta: { failure: "Couldn’t cancel the sign-in" },
  });
  return (
    <ConnectionSetupRow
      {...connection}
      setup={mutations.signInToStarchive()}
      action={action}
      description={message}
      progress="Signing in…"
      progressNote="Continue in your browser"
      onCancel={() => mutate()}
    />
  );
};

const ReadyRow = ({ account }: { readonly account: StarchiveAccount }) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation({
    ...mutations.signOutOfStarchive(),
    meta: { failure: "Couldn’t sign out of Starchive" },
  });
  return (
    <ConnectionRow
      {...connection}
      description={
        <>
          <Avatar
            seed={account.id}
            label={account.name}
            image={account.image}
            symbol={account.symbol}
            color={account.color}
          />
          <span className="truncate">{account.name}</span>
          <span className="truncate text-subtlest">{account.email}</span>
        </>
      }
      action={
        isPending ? (
          <ActionProgress className="shimmer-text">Signing out…</ActionProgress>
        ) : (
          <div className="flex shrink-0 items-center gap-2">
            <StatusPill tone="success">Connected</StatusPill>
            <ActionsMenu label="Starchive actions" size="sm">
              <Menu.Item icon={LogOutIcon} onClick={() => mutate()}>
                Sign out
              </Menu.Item>
            </ActionsMenu>
          </div>
        )
      }
    />
  );
};

export const StarchiveRow = ({ status }: { readonly status: StarchiveStatus | undefined }) => {
  switch (status?._tag) {
    case undefined:
      return <ConnectionRowSkeleton {...connection} />;
    case "SignedOut":
      return <SignInRow action="Sign in" />;
    case "Ready":
      return <ReadyRow account={status.account} />;
    case "Failed":
      return status.canSignIn ? (
        <SignInRow action="Sign in again" message={status.message} />
      ) : (
        <ConnectionErrorRow {...connection} message={status.message} />
      );
  }
};
