import { File02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { EntryRef } from "@starlight/client";
import { IconButton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import type { ChatFileItem } from "#renderer/features/navigation/chat-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { RevealButton } from "./reveal-button.tsx";

interface Props {
  readonly file: EntryRef;
  readonly onShow: (item: ChatFileItem) => void;
}

export const OpenFileActions = ({ file, onShow }: Props) => {
  const { queries } = useStarlight();
  const { data: opened } = useQuery(queries.openedFile(file));
  if (!opened?.location) return null;

  const { entry, location, browsable } = opened;
  return (
    <>
      <IconButton
        label="Open File"
        icon={File02Icon}
        onClick={() => onShow({ _tag: "File", ref: entry.ref })}
      />
      {browsable ? <RevealButton file={entry.ref} location={location} /> : null}
    </>
  );
};
