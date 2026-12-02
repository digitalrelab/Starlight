import type { StarchiveAccount, StarchiveStatus } from "@starlight/client";
import { ActionProgress, Avatar, Button, Item, Skeleton, StatusPill } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { ConnectionErrorRow, ConnectionRow, ConnectionSetupRow } from "./connection-row.tsx";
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

export const StarchiveAccountCard = ({ account }: { readonly account: StarchiveAccount }) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation({
    ...mutations.signOutOfStarchive(),
    meta: { failure: "Couldn’t sign out of Starchive" },
  });
  return (
    <Item.Group title="Account">
      <Item.List>
        <Item.Root>
          <Item.Main>
            <Avatar
              seed={account.id}
              label={account.name}
              image={account.image}
              symbol={account.symbol}
              color={account.color}
              size="lg"
            />
            <Item.Content>
              <Item.Title className="truncate">{account.name}</Item.Title>
              <Item.Description className="truncate">{account.email}</Item.Description>
            </Item.Content>
          </Item.Main>
          {isPending ? (
            <ActionProgress className="shimmer-text">Signing out…</ActionProgress>
          ) : (
            <Button intent="secondary" onClick={() => mutate()}>
              Sign out
            </Button>
          )}
        </Item.Root>
      </Item.List>
    </Item.Group>
  );
};

export const StarchiveRow = ({ status }: { readonly status: StarchiveStatus | undefined }) => {
  switch (status?._tag) {
    case undefined:
      return <ConnectionRow {...connection} action={<Skeleton className="h-5 w-20 rounded-full" />} />;
    case "SignedOut":
      return <SignInRow action="Sign in" />;
    case "Ready":
      return <ConnectionRow {...connection} action={<StatusPill tone="success">Connected</StatusPill>} />;
    case "Failed":
      return status.canSignIn ? (
        <SignInRow action="Sign in again" message={status.message} />
      ) : (
        <ConnectionErrorRow {...connection} message={status.message} />
      );
  }
};
