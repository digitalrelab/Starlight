import type { EntryRef } from "@starlight/client";
import { DocumentIcon } from "@starlight/icons";
import { ActionsMenu, IconButton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { LocatedEntryItems } from "#renderer/features/entry-actions/located-entry-items.tsx";
import { useOpenItem } from "#renderer/features/navigation/use-opened.ts";
import { RevealButton } from "#renderer/features/viewer/reveal-button.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const OpenFileActions = ({ file }: { readonly file: EntryRef }) => {
  const { queries } = useStarlight();
  const open = useOpenItem();
  const { data: opened } = useQuery(queries.openedFile(file));
  if (!opened?.location) return null;

  const { entry, location, browsable } = opened;
  return (
    <>
      <IconButton
        label="Open File"
        icon={DocumentIcon}
        onClick={() => open({ _tag: "File", ref: entry.ref })}
      />
      {browsable ? <RevealButton file={entry.ref} location={location} /> : null}
      <ActionsMenu label="File actions">
        <LocatedEntryItems located={opened} />
      </ActionsMenu>
    </>
  );
};
