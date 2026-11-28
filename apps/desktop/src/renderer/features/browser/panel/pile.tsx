import type { Entry, EntryRef } from "@starlight/client";
import { renditionUrl } from "#shared/renditions.ts";
import { selectionId } from "#renderer/features/browser/selection.ts";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { KindIcon, itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { placeholderUrl } from "#renderer/lib/placeholder.ts";

const THUMBNAIL_SIZE = 160;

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
}

export const Pile = ({ projectId, directory, entries }: Props) => {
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
          backgroundImage: found?.placeholder ? `url(${placeholderUrl(found.placeholder)})` : undefined,
        }}
      >
        {found ? (
          <img
            src={renditionUrl(found.token, THUMBNAIL_SIZE * window.devicePixelRatio)}
            alt=""
            decoding="async"
            draggable={false}
            className="size-full object-cover"
          />
        ) : (
          <KindIcon kind={itemKindOf(entry)} className="size-8" />
        )}
      </div>
    );
  });
};
