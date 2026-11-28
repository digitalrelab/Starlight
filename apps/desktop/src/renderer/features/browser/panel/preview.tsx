import type { Entry, EntryRef, Media } from "@starlight/client";
import { cn } from "@starlight/ui";
import { renditionUrl } from "#shared/renditions.ts";
import { Inspector } from "#renderer/features/inspector/inspector.tsx";
import { FileTitle } from "#renderer/features/files/file-title.tsx";
import { KindIcon, itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import type { FinalFocus } from "#renderer/features/files/name-field.tsx";
import { fittedSize } from "#renderer/lib/fitted-size.ts";
import { placeholderUrl } from "#renderer/lib/placeholder.ts";
import { useEntryMedia } from "#renderer/features/files/directory-media.ts";
import { COVER, Pane, type PaneProps } from "./pane.tsx";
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
    className={cn(COVER, "cursor-zoom-in self-center bg-cover bg-center focus-ring")}
    style={
      media && {
        ...fittedSize(media, STILL_MAX_HEIGHT),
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

interface Props extends PaneProps {
  readonly projectId: string;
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
  const media = useEntryMedia(projectId, directory, entry);
  const settled = useSettled(defers);
  return (
    <Pane elementId={elementId} width={width} label={`Preview of ${entry.name}`}>
      <Still entry={entry} media={media} width={width} onOpen={onOpen} />
      <FileTitle
        projectId={projectId}
        directory={directory}
        entry={entry}
        className="px-1 font-medium"
        finalFocus={finalFocus}
      />
      {settled ? <Inspector projectId={projectId} directory={directory} entry={entry} /> : null}
    </Pane>
  );
};
