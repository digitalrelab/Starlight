import type { EntryRef } from "@starlight/client";
import { Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { BLUEPRINTS, type Blueprint, nameFor } from "./blueprints.ts";
import { startCreating } from "./session.ts";
import type { useNamingMenu } from "./use-naming-menu.ts";

export const useNewEntry = (onCompose: (directory: EntryRef, file: EntryRef, projectId: string) => void) => {
  const { queries, mutations, queryClient } = useStarlight();
  const create = useMutation(mutations.createEntry());
  return async (projectId: string, directory: EntryRef, blueprint: Blueprint, typed = "") => {
    const { kind, instant } = blueprint;
    const { entries } = await queryClient.ensureQueryData(queries.entries(projectId, directory));
    const name = nameFor(blueprint, typed, entries);
    if (typed === "" && !instant) return startCreating(directory, kind, name);
    create.mutate(
      { projectId, directory, name, kind },
      {
        onSuccess: (created) => {
          if (kind === "file") onCompose(directory, created, projectId);
        },
        onError: (error) => startCreating(directory, kind, name, error.message),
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
