import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type Entry, type EntryRef, entryKey, entryReference, stableKey } from "@starlight/client";
import { Button, Icon, Theater, useShortcuts } from "@starlight/ui";
import { useEffect, useEffectEvent, useState } from "react";
import { type Contents, type TrailOf, useLoadMore } from "#renderer/features/files/contents.ts";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { Inspector } from "#renderer/features/inspector/inspector.tsx";
import {
  INSPECTOR_SHORTCUT,
  InspectorToggle,
  inspectorPanel,
  toggleInspector,
} from "#renderer/features/inspector/inspector-toggle.tsx";
import { usePanel } from "#renderer/lib/panel.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { FileStage } from "./file-stage.tsx";
import { FolderNavigation } from "./folder-navigation.tsx";
import { FileTitle } from "#renderer/features/files/file-title.tsx";
import { fileBytes } from "#renderer/features/files/file-bytes.ts";
import { fileIsText } from "#renderer/features/files/file-is-text.ts";
import { loadCodeEditor, loadDocumentEditor } from "./editors.ts";
import { NEXT_SHORTCUT, Pager, PREVIOUS_SHORTCUT } from "./pager.tsx";
import { loadPdfViewer } from "./pdf-viewer.ts";
import { isPicture, pictureUrl, presentationOf } from "./presentation.ts";
import { StatusSlot } from "./status-slot.ts";

interface Props {
  readonly projectId: string;
  readonly name: string;
  readonly contents: Contents;
  readonly file: EntryRef;
  readonly composing: boolean;
  readonly onShow: (file: EntryRef) => void;
  readonly onClose: () => void;
}

const usePrefetch = (projectId: string, trailOf: TrailOf, details: boolean) => {
  const { queryClient, queries } = useStarlight();
  return (entry: Entry) => {
    const directory = trailOf(entry).at(-1)?.ref;
    if (!directory) return;
    if (details) void queryClient.prefetchQuery(queries.fileDetails(projectId, directory, entry));
    const presentation = presentationOf(entry);
    if (presentation === "none") return;
    void queryClient.query(queries.fileSource(projectId, directory, entry)).then(
      (source) => {
        if (presentation === "markdown") {
          void loadDocumentEditor();
          return queryClient.prefetchQuery(fileBytes(source));
        }
        if (presentation === "text")
          return queryClient.query(fileIsText(source)).then((isText) => {
            if (!isText) return;
            void loadCodeEditor().then(({ preloadLanguage }) => preloadLanguage(entry.name));
            return queryClient.prefetchQuery(fileBytes(source));
          });
        if (presentation === "pdf") void loadPdfViewer();
        if (isPicture(presentation)) new Image().src = pictureUrl(source, presentation);
      },
      () => undefined,
    );
  };
};

export const FileViewer = ({ projectId, name, contents, file, composing, onShow, onClose }: Props) => {
  const inspectorOpen = usePanel(inspectorPanel).open;
  const { entries, media, trailOf, hasMore } = contents;
  const files = entries.filter((entry) => entry.kind === "file");
  const sequenced = files.length > 1;
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  const listedAt = files.findIndex(({ ref }) => ref.id === file.id && ref.source === file.source);
  const [shownAt, setShownAt] = useState(listedAt);
  const [shownFileId, setShownFileId] = useState(files[listedAt]?.fileId ?? null);
  const index =
    listedAt >= 0 ? listedAt : files.findIndex(({ fileId }) => fileId !== null && fileId === shownFileId);
  const current = files[index];
  const folder = current && trailOf(current).at(-1);
  if (index >= 0 && index !== shownAt) setShownAt(index);
  if (current && current.fileId !== shownFileId) setShownFileId(current.fileId);
  const previous = index > 0 ? files[index - 1] : undefined;
  const next = index >= 0 ? files[index + 1] : undefined;
  const prefetch = usePrefetch(projectId, trailOf, inspectorOpen);
  useLoadMore(entries.length - files.length + index, contents);
  useEffect(() => {
    if (next) prefetch(next);
    if (previous) prefetch(previous);
  }, [prefetch, next, previous]);

  const recover = useEffectEvent((found: Entry | undefined) => {
    const fallback = found ?? files[Math.min(shownAt, files.length - 1)];
    if (fallback) onShow(fallback.ref);
    else onClose();
  });
  useEffect(() => {
    if (listedAt < 0) recover(current);
  }, [listedAt, current]);

  const showPrevious = previous && (() => onShow(previous.ref));
  const showNext = next && (() => onShow(next.ref));
  useShortcuts([
    { shortcut: PREVIOUS_SHORTCUT, run: showPrevious },
    { shortcut: NEXT_SHORTCUT, run: showNext },
    { shortcut: INSPECTOR_SHORTCUT, run: toggleInspector },
  ]);

  const inspected = inspectorOpen && folder ? { entry: current, folder } : undefined;

  return (
    <Theater.Root onClose={onClose}>
      <Theater.Header className="h-titlebar pl-traffic-lights app-drag">
        <Theater.Start className="app-no-drag">
          <Button onClick={onClose} className="max-w-48">
            <Icon icon={ArrowLeft01Icon} />
            <span className="truncate">{name}</span>
          </Button>
        </Theater.Start>
        <Theater.Title>
          {folder ? (
            <FileTitle
              key={entryKey(current.ref)}
              projectId={projectId}
              directory={folder.ref}
              entry={current}
              token={media?.get(current.fileId)?.token ?? null}
              className="app-no-drag"
            />
          ) : null}
          <span ref={setStatusSlot} className="flex shrink-0 items-center empty:hidden" />
        </Theater.Title>
        <Theater.End className="app-no-drag">
          {sequenced && !inspected ? (
            <>
              <Pager onPrevious={showPrevious} onNext={showNext} />
              <Theater.Separator />
            </>
          ) : null}
          {current ? (
            <FavoriteButton
              projectId={projectId}
              target={entryReference(current.ref)}
              name={current.name}
              size="md"
            />
          ) : null}
          <InspectorToggle />
          <Theater.Close />
        </Theater.End>
      </Theater.Header>
      <Theater.Body
        aside={
          inspected ? (
            <>
              {sequenced ? (
                <FolderNavigation
                  name={name}
                  files={files}
                  hasMore={hasMore}
                  media={media}
                  index={index}
                  onPrevious={showPrevious}
                  onNext={showNext}
                  onShow={onShow}
                  onIntent={prefetch}
                />
              ) : null}
              <Inspector
                projectId={projectId}
                directory={inspected.folder.ref}
                directoryName={inspected.folder.name}
                entry={inspected.entry}
              />
            </>
          ) : null
        }
      >
        <Theater.Stage>
          {folder ? (
            <StatusSlot.Target value={statusSlot}>
              <FileStage
                key={stableKey(current)}
                projectId={projectId}
                directory={folder.ref}
                entry={current}
                composing={composing}
              />
            </StatusSlot.Target>
          ) : null}
        </Theater.Stage>
      </Theater.Body>
    </Theater.Root>
  );
};
