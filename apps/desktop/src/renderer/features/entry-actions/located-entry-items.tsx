import type { Crumb, Entry, EntryRef, LocatedEntry } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { usePathIn } from "#renderer/features/navigation/folder-names.ts";
import { MissingItem } from "#renderer/features/references/missing-item.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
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

export const LinkedEntryItems = ({ entry }: { readonly entry: EntryRef }) => {
  const { queries } = useStarlight();
  const { data: located, isError } = useQuery(queries.locatedEntry(entry));
  if (isError) return <MissingItem />;
  return located ? <LocatedEntryItems located={located} /> : null;
};
