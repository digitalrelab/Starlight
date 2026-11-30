import type { Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { Item } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  defaultStartPlace,
  PROJECT_START_PLACES,
  projectStartPlace,
  START_PLACES,
} from "#renderer/features/projects/start-place.ts";
import { SettingsSelect } from "#renderer/features/settings/settings-select.tsx";
import { PLACES } from "#renderer/features/worktrees/places.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const SELECT_ID = "start-place";

const LABELS = { project: PLACES.project.label, copy: PLACES.copy.label };

const StartPlaceGroup = ({ children }: { readonly children: ReactNode }) => (
  <Item.Group title="New chats">
    <Item.List>
      <Item.Root>
        <Item.Content>
          <Item.Title htmlFor={SELECT_ID}>Start new chats in</Item.Title>
          <Item.Description>A separate copy gives each chat its own Git worktree and branch</Item.Description>
        </Item.Content>
        {children}
      </Item.Root>
    </Item.List>
  </Item.Group>
);

export const DefaultStartPlace = () => (
  <StartPlaceGroup>
    <SettingsSelect
      id={SELECT_ID}
      values={START_PLACES}
      labels={LABELS}
      value={useStore(defaultStartPlace)}
      onValueChange={defaultStartPlace.set}
    />
  </StartPlaceGroup>
);

export const ProjectStartPlace = ({ project }: { readonly project: Project }) => {
  const { queries } = useStarlight();
  const { data: options } = useQuery(queries.worktreeOptions(project.id));
  const fallback = useStore(defaultStartPlace);
  const setting = projectStartPlace(project.id);
  const place = useStore(setting);
  if (!options || options._tag === "Unavailable") return null;
  return (
    <StartPlaceGroup>
      <SettingsSelect
        id={SELECT_ID}
        values={PROJECT_START_PLACES}
        labels={{ default: `Use default (${LABELS[fallback]})`, ...LABELS }}
        value={place}
        onValueChange={setting.set}
      />
    </StartPlaceGroup>
  );
};
