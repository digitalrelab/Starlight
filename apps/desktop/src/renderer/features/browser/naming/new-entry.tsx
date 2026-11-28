import { DirectoryMissing, type EntryRef } from "@starlight/client";
import { Menu, toasts } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { composeLink } from "#renderer/features/browser/directory-search.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { BLUEPRINTS, type Blueprint, nameFor } from "./blueprints.ts";
import { startCreating } from "./session.ts";
import type { useNamingMenu } from "./use-naming-menu.ts";

interface NewEntry {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly blueprint: Blueprint;
  readonly typed?: string;
}

const showFailure = (error: Error) => {
  toasts.add({ title: "Couldn’t create the item", description: error.message, priority: "high" });
};

export const useNewEntry = () => {
  const navigate = useNavigate();
  const { queries, mutations, queryClient } = useStarlight();
  const create = useMutation(mutations.nameEntry());
  return async ({ projectId, directory, blueprint, typed = "" }: NewEntry) => {
    const { kind, instant } = blueprint;
    const listing = await queryClient
      .ensureQueryData(queries.entries(projectId, directory))
      .catch(showFailure);
    if (!listing) return;
    const name = nameFor(blueprint, typed, listing.entries);
    if (typed === "" && !instant) return startCreating(directory, kind, name);
    create.mutate(
      { projectId, directory, name, kind },
      {
        onSuccess: (created) => {
          if (kind === "file") void navigate(composeLink(projectId, directory, created));
        },
        onError: (error) => {
          if (error instanceof DirectoryMissing) showFailure(error);
          else startCreating(directory, kind, name, error.message);
        },
      },
    );
  };
};

export const NewEntryItems = ({
  pick,
  start,
}: {
  readonly pick: (blueprint: Blueprint) => void;
  readonly start: ReturnType<typeof useNamingMenu>["start"];
}) =>
  BLUEPRINTS.map((blueprint) => (
    <Menu.Item key={blueprint.key} icon={blueprint.icon} onClick={start(() => pick(blueprint))}>
      New {blueprint.label}
    </Menu.Item>
  ));
