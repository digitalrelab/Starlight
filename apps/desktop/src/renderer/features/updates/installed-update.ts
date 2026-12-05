import { useStore } from "@starlight/store";
import { addToast } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatVersion } from "#renderer/lib/format.ts";
import { anyString, defineStored } from "#renderer/lib/storage.ts";

const currentVersion = defineStored("updates.current-version", anyString, "");
const previousVersion = defineStored("updates.previous-version", anyString, "");
const announcedVersion = defineStored("updates.announced-version", anyString, "");

const rememberVersion = (version: string) => {
  const last = currentVersion.get();
  if (version === last) return;
  previousVersion.set(last);
  currentVersion.set(version);
};

export const useInstalledChanges = (version: string | undefined) => {
  const { queries } = useStarlight();
  const isRemembered = useStore(currentVersion) === version;
  const previous = useStore(previousVersion);
  return useQuery(queries.updateChanges(isRemembered ? previous : "")).data;
};

export const useUpdateMessage = () => {
  const { queries } = useStarlight();
  const router = useRouter();
  const { data: updater } = useQuery(queries.updater());
  const version = updater?.version;
  const unannounced = useStore(announcedVersion) === version ? undefined : version;
  const changes = useInstalledChanges(unannounced);

  useEffect(() => {
    if (version) rememberVersion(version);
  }, [version]);

  useEffect(() => {
    if (!unannounced || !changes) return;
    announcedVersion.set(unannounced);
    addToast({
      title: `Updated to ${formatVersion(unannounced)}`,
      action: { label: "See what's new", run: () => router.navigate({ to: "/settings/updates" }) },
    });
  }, [unannounced, changes, router]);
};
