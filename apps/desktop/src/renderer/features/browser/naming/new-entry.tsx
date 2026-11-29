import { DirectoryMissing, type EntryRef } from "@starlight/client";
import { Menu, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { composeLink } from "#renderer/features/navigation/entry-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { BLUEPRINTS, type Blueprint, nameFor } from "./blueprints.ts";
import { startCreating } from "./session.ts";

interface NewEntry {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly blueprint: Blueprint;
  readonly typed?: string;
}

const showFailure = (error: Error) => {
  toastFailure("Couldn’t create the item", error.message);
};

export const useNewEntry = () => {
  const navigate = useNavigate();
  const { queries, mutations, queryClient } = useStarlight();
  const create = useMutation(mutations.nameEntry());
  return async ({ projectId, directory, blueprint, typed = "" }: NewEntry) => {
    const { kind, instant } = blueprint;
    const entries = queries.entries(projectId, directory);
    const listing = await queryClient.ensureQueryData(entries).catch(showFailure);
    if (!listing) return;
    const name = nameFor(blueprint, typed, listing.entries);
    if (typed === "" && !instant) {
      startCreating(directory, kind, name);
      await queryClient.fetchQuery({ ...entries, staleTime: Infinity }).catch(showFailure);
      return;
    }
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

export const NewEntryItems = ({ pick }: { readonly pick: (blueprint: Blueprint) => void }) =>
  BLUEPRINTS.map((blueprint) => (
    <Menu.Item key={blueprint.key} icon={blueprint.icon} onClick={() => pick(blueprint)}>
      New {blueprint.label}
    </Menu.Item>
  ));
