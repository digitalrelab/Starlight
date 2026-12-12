import { type EntryRef, entryReference, type LocatedEntry } from "@starlight/client";
import { Menu } from "@starlight/ui";
import { entryLink, revealLink } from "#renderer/features/navigation/entry-links.ts";
import { usePathIn } from "#renderer/features/navigation/folder-names.ts";
import { OpenMenuItems } from "#renderer/features/navigation/open-menu-items.tsx";
import { useIsShown } from "#renderer/features/navigation/shown-references.ts";
import { MissingItem } from "#renderer/features/references/missing-item.tsx";
import { useLocatedEntry } from "#renderer/features/references/use-reference.ts";
import { EntryMenuItems } from "./entry-menu-items.tsx";
import { SystemMenuItems } from "./system-menu-items.tsx";

interface ProjectEntryProps {
  readonly projectId: string;
  readonly located: LocatedEntry;
}

const ProjectEntryItems = ({ projectId, located: { entry, trail } }: ProjectEntryProps) => {
  const relativePath = usePathIn(projectId)?.(trail, entry) ?? null;
  return <SystemMenuItems targets={[{ ...entry, relativePath }]} />;
};

const SystemItems = ({ located }: { readonly located: LocatedEntry }) =>
  located.location ? (
    <ProjectEntryItems projectId={located.location.project} located={located} />
  ) : (
    <SystemMenuItems targets={[{ ...located.entry, relativePath: null }]} />
  );

export const LocatedEntryItems = ({ located }: { readonly located: LocatedEntry }) => {
  const { entry, location, browsable, trail } = located;
  const shown = useIsShown(entryReference(entry.ref));
  const open = shown ? undefined : entryLink(located);
  const folder = entry.kind === "file" && location && browsable ? revealLink(entry.ref, location) : undefined;
  if (location && browsable)
    return (
      <EntryMenuItems
        projectId={location.project}
        entry={entry}
        trailOf={() => trail}
        open={open}
        folder={folder}
      />
    );
  return (
    <OpenMenuItems open={open}>
      <SystemItems located={located} />
    </OpenMenuItems>
  );
};

export const LinkedEntryItems = ({ entry }: { readonly entry: EntryRef }) => {
  const { data: located, isError } = useLocatedEntry(entry);
  if (isError) return <MissingItem />;
  return located ? <LocatedEntryItems located={located} /> : <Menu.Pending />;
};
