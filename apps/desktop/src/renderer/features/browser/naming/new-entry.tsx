import { DirectoryMissing, type EntryRef } from "@starlight/client";
import { Menu, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { composeLink } from "#renderer/features/navigation/opened-item.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { BLUEPRINTS, type Blueprint, UNTITLED, untitledName, withExtension } from "./blueprints.ts";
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
  const addEmptyFile = useMutation(mutations.addEmptyFile());
  return async ({ projectId, directory, blueprint, typed = "", showFolder }: NewEntry) => {
    const { kind, instant } = blueprint;
    const entries = queries.entries(projectId, directory);
    const nameInFolder = async (name: string, problem?: string) => {
      await showFolder?.();
      startCreating(directory, kind, name, problem);
    };
    const failInFolder = async (error: Error) => {
      await showFolder?.();
      showFailure(error);
    };

    if (typed === "" && !instant) {
      const listing = await queryClient.ensureQueryData(entries).catch(failInFolder);
      if (!listing) return;
      await nameInFolder(untitledName(blueprint, listing.entries));
      await queryClient.fetchQuery({ ...entries, staleTime: Infinity }).catch(showFailure);
      return;
    }

    const request = { projectId, directory, name: withExtension(blueprint, typed || UNTITLED) };
    const callbacks = {
      onSuccess: (created: EntryRef) =>
        void (kind === "file" ? navigate(composeLink(created)) : showFolder?.()),
      onError: (error: Error) =>
        void (error instanceof DirectoryMissing
          ? failInFolder(error)
          : nameInFolder(request.name, error.message)),
    };
    if (typed === "") addEmptyFile.mutate(request, callbacks);
    else create.mutate({ ...request, kind }, callbacks);
  };
};

export const NewEntryItems = ({ pick }: { readonly pick: (blueprint: Blueprint) => void }) =>
  BLUEPRINTS.map((blueprint) => (
    <Menu.Item key={blueprint.key} icon={blueprint.icon} onClick={() => pick(blueprint)}>
      New {blueprint.label}
    </Menu.Item>
  ));
