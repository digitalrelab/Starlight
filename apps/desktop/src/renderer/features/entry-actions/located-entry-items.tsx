import type { Crumb, Entry, LocatedEntry } from "@starlight/client";
import { usePathIn } from "#renderer/features/navigation/folder-names.ts";
import { SystemMenuItems } from "./system-menu-items.tsx";

interface ProjectEntryProps {
  readonly projectId: string;
  readonly trail: ReadonlyArray<Crumb>;
  readonly entry: Entry;
}

const ProjectEntryItems = ({ projectId, trail, entry }: ProjectEntryProps) => (
  <SystemMenuItems
    target={{ ref: entry.ref, kind: entry.kind, relativePath: usePathIn(projectId)?.(trail, entry) ?? null }}
  />
);

export const LocatedEntryItems = ({
  located: { entry, location, trail },
}: {
  readonly located: LocatedEntry;
}) =>
  location ? (
    <ProjectEntryItems projectId={location.project} trail={trail} entry={entry} />
  ) : (
    <SystemMenuItems target={{ ref: entry.ref, kind: entry.kind, relativePath: null }} />
  );
