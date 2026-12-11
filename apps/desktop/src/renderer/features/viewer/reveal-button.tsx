import type { EntryLocation, EntryRef } from "@starlight/client";
import { FolderIcon } from "@starlight/icons";
import { IconButton } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { revealLink } from "#renderer/features/navigation/entry-links.ts";
import { GO_TO_FOLDER } from "#renderer/features/navigation/open-menu-items.tsx";

interface Props {
  readonly file: EntryRef;
  readonly location: EntryLocation;
}

export const RevealButton = ({ file, location }: Props) => (
  <IconButton label={GO_TO_FOLDER} icon={FolderIcon} render={<Link {...revealLink(file, location)} />} />
);
