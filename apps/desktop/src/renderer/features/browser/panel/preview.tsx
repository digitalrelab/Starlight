import { type Entry, type EntryRef, entryKey, type Media } from "@starlight/client";
import { Card } from "@starlight/ui";
import { renditionUrl } from "#shared/renditions.ts";
import { Inspector } from "#renderer/features/inspector/inspector.tsx";
import { EditableName } from "#renderer/features/files/editable-name.tsx";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { KindIcon, itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import type { FinalFocus } from "#renderer/features/files/name-field.tsx";
import { placeholderUrl } from "#renderer/lib/placeholder.ts";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { useSettled } from "./use-settled.ts";

const STILL_MAX_HEIGHT = 420;

interface StillProps {
  readonly entry: Entry;
  readonly media: Media | undefined;
  readonly width: number;
  readonly onOpen: () => void;
}

const Still = ({ entry, media, width, onOpen }: StillProps) => (
  <button
    type="button"
    aria-label={`Open ${entry.name}`}
    onClick={onOpen}
    className="grid aspect-4/3 w-full shrink-0 cursor-zoom-in place-items-center self-center overflow-hidden rounded-md bg-surface-sunken bg-cover bg-center focus-ring"
    style={
      media && {
        aspectRatio: `${media.width} / ${media.height}`,
        width: `min(100%, ${(STILL_MAX_HEIGHT * media.width) / media.height}px)`,
        backgroundImage: media.placeholder ? `url(${placeholderUrl(media.placeholder)})` : undefined,
      }
    }
  >
    {media ? (
      <img
        src={renditionUrl(media.token, width * window.devicePixelRatio)}
        alt=""
        decoding="async"
        draggable={false}
        className="size-full object-contain"
      />
    ) : (
      <KindIcon kind={itemKindOf(entry)} className="size-10" />
    )}
  </button>
);

interface Props {
  readonly projectId: string;
  readonly elementId: string;
  readonly width: number;
  readonly directory: EntryRef;
  readonly entry: Entry;
  readonly defers: boolean;
  readonly onOpen: () => void;
  readonly finalFocus: FinalFocus;
}

export const PreviewColumn = ({
  projectId,
  elementId,
  width,
  directory,
  entry,
  defers,
  onOpen,
  finalFocus,
}: Props) => {
  const media = useDirectoryMedia(projectId, directory)?.get(entryKey(entry.ref));
  const settled = useSettled(defers);
  return (
    <Card
      id={elementId}
      render={<aside />}
      aria-label={`Preview of ${entry.name}`}
      style={{ width }}
      className="flex h-full shrink-0 flex-col gap-3 overflow-hidden p-3"
    >
      <Still entry={entry} media={media} width={width} onOpen={onOpen} />
      <div className="flex min-w-0 items-center gap-0.5 px-1 font-medium">
        <EntryIcon kind={itemKindOf(entry)} token={media?.token ?? null} />
        <EditableName projectId={projectId} directory={directory} entry={entry} finalFocus={finalFocus} />
      </div>
      {settled ? <Inspector projectId={projectId} directory={directory} entry={entry} /> : null}
    </Card>
  );
};
