import type { Entry, EntryRef } from "@starlight/client";
import { selectionId } from "#renderer/features/browser/selection.ts";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { placeholderImage } from "#renderer/lib/placeholder.ts";
import { Thumbnail } from "./thumbnail.tsx";

const THUMBNAIL_SHARE = 0.5;

const FAN = [
  "rotate(0deg)",
  "translate(10%, -6%) rotate(5deg)",
  "translate(-10%, 6%) rotate(-5deg)",
  "translate(-6%, 8%) rotate(10deg)",
];

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly entries: ReadonlyArray<Entry>;
  readonly width: number;
}

export const Pile = ({ projectId, directory, entries, width }: Props) => {
  const media = useDirectoryMedia(projectId, directory);
  const top = entries.slice(-FAN.length);
  return top.map((entry, index) => {
    const found = media?.get(entry.fileId);
    return (
      <div
        key={selectionId(entry)}
        className="col-start-1 row-start-1 grid aspect-4/5 h-3/5 place-items-center overflow-hidden rounded-md bg-surface-raised bg-cover bg-center shadow-overlay transition-[transform,opacity] duration-200 motion-reduce:transition-none starting:opacity-0"
        style={{
          transform: FAN[top.length - 1 - index],
          backgroundImage: placeholderImage(found?.placeholder),
        }}
      >
        <Thumbnail entry={entry} media={found} width={width * THUMBNAIL_SHARE} className="object-cover" />
      </div>
    );
  });
};
