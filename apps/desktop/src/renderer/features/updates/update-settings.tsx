import { Icon, RefreshDotIcon } from "@starlight/icons";
import { Button, cn, Item, StatusPill } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatVersion } from "#renderer/lib/format.ts";
import { useInstalledChanges } from "./installed-update.ts";
import { UpdateAction } from "./update-action.tsx";
import { updateStatus } from "./update-status.ts";
import { WhatsNew } from "./whats-new.tsx";

export const UpdateSettings = () => {
  const { queries, mutations } = useStarlight();
  const { data: updater } = useQuery(queries.updater());
  const installedChanges = useInstalledChanges(updater?.version);
  const check = useMutation(mutations.checkForUpdates());
  if (!updater) return null;

  const { tone, label } = updateStatus(updater);

  return (
    <>
      <Item.List>
        <Item.Root className="min-h-20">
          <Item.Content className="gap-1.5">
            <Item.Title className="text-lg font-medium">Starlight</Item.Title>
            <div className="flex items-center gap-2">
              <span className="text-sm text-subtle tabular-nums">{formatVersion(updater.version)}</span>
              <StatusPill tone={tone} pulse={updater.checking}>
                {label}
              </StatusPill>
            </div>
          </Item.Content>
          {updater.update ? (
            <UpdateAction update={updater.update} />
          ) : (
            <Button onClick={() => check.mutate()} disabled={!updater.enabled || updater.checking}>
              <Icon icon={RefreshDotIcon} className={cn(updater.checking && "animate-spin")} />
              Check for updates
            </Button>
          )}
        </Item.Root>
      </Item.List>
      {updater.update?.changes ? (
        <Item.List className="py-4">
          <WhatsNew version={updater.update.version} changes={updater.update.changes} />
        </Item.List>
      ) : null}
      {installedChanges ? (
        <Item.List className="py-4">
          <WhatsNew version={updater.version} changes={installedChanges} isInstalled />
        </Item.List>
      ) : null}
    </>
  );
};
