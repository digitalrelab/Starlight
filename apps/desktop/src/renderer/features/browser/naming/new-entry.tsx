import { DirectoryMissing, type EntryRef, type Listing } from "@starlight/client";
import { Menu, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { composeLink } from "#renderer/features/navigation/opened-item.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { BLUEPRINTS, type Blueprint, untitledName, withExtension } from "./blueprints.ts";
import { startCreating } from "./session.ts";

interface NewEntry {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly blueprint: Blueprint;
  readonly typed?: string;
  readonly showFolder?: () => Promise<void>;
}

const showFailure = (error: Error) => {
  toastFailure("Couldn’t create the item", error.message);
};

export const useNewEntry = () => {
  const navigate = useNavigate();
  const { queries, mutations, queryClient } = useStarlight();
  const create = useMutation(mutations.nameEntry());
  return async ({ projectId, directory, blueprint, typed = "", showFolder }: NewEntry) => {
    const { kind, instant } = blueprint;
    const entries = queries.entries(projectId, directory);
    const untitledIn = (listing: Listing) => untitledName(blueprint, listing.entries);
    const nameInFolder = async (name: string, problem?: string) => {
      await showFolder?.();
      startCreating(directory, kind, name, problem);
    };
    const failInFolder = async (error: Error) => {
      await showFolder?.();
      showFailure(error);
    };

    if (typed === "" && !instant) {
      const suggested = await queryClient.ensureQueryData(entries).then(untitledIn, failInFolder);
      if (!suggested) return;
      await nameInFolder(suggested);
      await queryClient.fetchQuery({ ...entries, staleTime: Infinity }).catch(showFailure);
      return;
    }

    const name =
      typed === ""
        ? await queryClient.fetchQuery({ ...entries, staleTime: 0 }).then(untitledIn, failInFolder)
        : withExtension(blueprint, typed);
    if (!name) return;
    create.mutate(
      { projectId, directory, name, kind },
      {
        onSuccess: (created) => void (kind === "file" ? navigate(composeLink(created)) : showFolder?.()),
        onError: (error) =>
          void (error instanceof DirectoryMissing ? failInFolder(error) : nameInFolder(name, error.message)),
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
