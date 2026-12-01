import type { EntryLocation, EntryRef } from "@starlight/client";
import { FolderOpenIcon } from "@starlight/icons";
import { IconButton } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { revealLink } from "#renderer/features/navigation/entry-links.ts";

interface Props {
  readonly file: EntryRef;
  readonly location: EntryLocation;
}

export const RevealButton = ({ file, location }: Props) => (
  <IconButton
    label="Show in Folder"
    icon={FolderOpenIcon}
    render={<Link {...revealLink(file, location)} />}
  />
);
