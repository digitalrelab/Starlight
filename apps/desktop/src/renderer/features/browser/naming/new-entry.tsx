import { DirectoryMissing, type EntryRef } from "@starlight/client";
import { Menu, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { composeLink } from "#renderer/features/navigation/opened-item.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { BLUEPRINTS, type Blueprint, nameFor } from "./blueprints.ts";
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
    const isUntitled = typed === "";
    const needsNaming = isUntitled && !instant;
    const opensFile = kind === "file" && !needsNaming;

    const fail = async (error: Error, name?: string) => {
      if (opensFile) await showFolder?.();
      if (name === undefined || error instanceof DirectoryMissing) showFailure(error);
      else startCreating(directory, kind, name, error.message);
    };

    if (!opensFile) await showFolder?.();
    const listing = await (
      opensFile && isUntitled
        ? queryClient.fetchQuery({ ...entries, staleTime: 0 })
        : queryClient.ensureQueryData(entries)
    ).catch((error: Error) => fail(error));
    if (!listing) return;
    const name = nameFor(blueprint, typed, listing.entries);
    if (needsNaming) {
      startCreating(directory, kind, name);
      await queryClient.fetchQuery({ ...entries, staleTime: Infinity }).catch(showFailure);
      return;
    }
    create.mutate(
      { projectId, directory, name, kind },
      {
        onSuccess: (created) => {
          if (kind === "file") void navigate(composeLink(created));
        },
        onError: (error) => void fail(error, name),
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
