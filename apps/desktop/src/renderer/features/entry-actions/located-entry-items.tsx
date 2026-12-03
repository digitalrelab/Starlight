import type { Crumb, Entry, LocatedEntry } from "@starlight/client";
import { usePathIn } from "#renderer/features/navigation/folder-names.ts";
import { SystemMenuItems } from "./system-menu-items.tsx";

interface ProjectEntryProps {
  readonly projectId: string;
  readonly trail: ReadonlyArray<Crumb>;
  readonly entry: Entry;
}

const ProjectEntryItems = ({ projectId, trail, entry }: ProjectEntryProps) => {
  const relativePath = usePathIn(projectId)?.(trail, entry) ?? null;
  return <SystemMenuItems target={{ ...entry, relativePath }} />;
};

interface Props {
  readonly located: LocatedEntry;
}

export const LocatedEntryItems = ({ located: { entry, location, trail } }: Props) =>
  location ? (
    <ProjectEntryItems projectId={location.project} trail={trail} entry={entry} />
  ) : (
    <SystemMenuItems target={{ ...entry, relativePath: null }} />
  );
