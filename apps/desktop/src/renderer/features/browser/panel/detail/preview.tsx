import type { Entry, EntryRef, Media } from "@starlight/client";
import { cn } from "@starlight/ui";
import { Inspector } from "#renderer/features/inspector/inspector.tsx";
import { FileTitle } from "#renderer/features/files/file-title.tsx";
import type { FinalFocus } from "#renderer/features/files/name-field.tsx";
import { fittedSize } from "#renderer/lib/fitted-size.ts";
import { placeholderImage } from "#renderer/lib/placeholder.ts";
import { useEntryMedia } from "#renderer/features/files/directory-media.ts";
import { useSettled } from "#renderer/features/browser/panel/use-settled.ts";
import { COVER, DetailPane, type DetailPaneProps } from "./pane.tsx";
import { Thumbnail } from "./thumbnail.tsx";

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
        ...fittedSize(media.thumbnail, STILL_MAX_HEIGHT),
        backgroundImage: placeholderImage(media.placeholder),
      }
    }
  >
    <Thumbnail entry={entry} media={media} width={width} className="object-contain" />
  </button>
);

interface Props extends DetailPaneProps {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly directoryName: string;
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
  directoryName,
  entry,
  defers,
  onOpen,
  finalFocus,
}: Props) => {
  const media = useEntryMedia(projectId, directory, entry);
  const settled = useSettled(defers);
  return (
    <DetailPane elementId={elementId} width={width} label={`Preview of ${entry.name}`}>
      <Still entry={entry} media={media} width={width} onOpen={onOpen} />
      <FileTitle
        projectId={projectId}
        directory={directory}
        entry={entry}
        token={media?.token ?? null}
        className="px-1 font-medium"
        finalFocus={finalFocus}
      />
      {settled ? (
        <Inspector projectId={projectId} directory={directory} directoryName={directoryName} entry={entry} />
      ) : null}
    </DetailPane>
  );
};
