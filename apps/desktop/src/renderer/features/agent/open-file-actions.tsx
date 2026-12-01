import { File02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { EntryRef } from "@starlight/client";
import { IconButton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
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
        icon={File02Icon}
        onClick={() => open({ _tag: "File", ref: entry.ref })}
      />
      {browsable ? <RevealButton file={entry.ref} location={location} /> : null}
    </>
  );
};
