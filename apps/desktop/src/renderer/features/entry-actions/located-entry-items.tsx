import { type EntryRef, entryReference, type LocatedEntry } from "@starlight/client";
import { Menu } from "@starlight/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { entryLink, revealLink } from "#renderer/features/navigation/entry-links.ts";
import { usePathIn } from "#renderer/features/navigation/folder-names.ts";
import { OpenMenuItems } from "#renderer/features/navigation/open-menu-items.tsx";
import { useIsShown } from "#renderer/features/navigation/shown-references.ts";
import { MissingItem } from "#renderer/features/references/missing-item.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { EntryMenuItems } from "./entry-menu-items.tsx";
import { SystemMenuItems } from "./system-menu-items.tsx";

interface ProjectEntryProps {
  readonly projectId: string;
  readonly located: LocatedEntry;
}

const ProjectEntryItems = ({ projectId, located: { entry, trail } }: ProjectEntryProps) => {
  const relativePath = usePathIn(projectId)?.(trail, entry) ?? null;
  return <SystemMenuItems target={{ ...entry, relativePath }} />;
};

const SystemItems = ({ located }: { readonly located: LocatedEntry }) =>
  located.location ? (
    <ProjectEntryItems projectId={located.location.project} located={located} />
  ) : (
    <SystemMenuItems target={{ ...located.entry, relativePath: null }} />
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
  const { queries } = useStarlight();
  const queryClient = useQueryClient();
  const { data: located, isError } = useQuery({
    ...queries.locatedEntry(entry),
    placeholderData: () => queryClient.getQueryData(queries.openedFile(entry).queryKey),
  });
  if (isError) return <MissingItem />;
  return located ? <LocatedEntryItems located={located} /> : <Menu.Pending />;
};
