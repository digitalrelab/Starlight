import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { Button, Icon, Theater, useShortcuts } from "@starlight/ui";
import { useEffect, useEffectEvent, useState } from "react";
import { Inspector } from "#renderer/features/inspector/inspector.tsx";
import {
  INSPECTOR_SHORTCUT,
  InspectorToggle,
  inspectorPreference,
  toggleInspector,
} from "#renderer/features/inspector/inspector-toggle.tsx";
import { useStore } from "#renderer/lib/store.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { FileStage } from "./file-stage.tsx";
import { FileTitle } from "./file-title.tsx";
import { FolderNavigation } from "./folder-navigation.tsx";
import { fileBytes } from "#renderer/features/files/file-bytes.ts";
import { fileIsText } from "#renderer/features/files/file-is-text.ts";
import { loadCodeEditor, loadDocumentEditor } from "./editors.ts";
import { NEXT_SHORTCUT, Pager, PREVIOUS_SHORTCUT } from "./pager.tsx";
import { pictureUrl, presentationOf } from "./presentation.ts";
import { StatusSlot } from "./status-slot.ts";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly directoryName: string;
  readonly entries: ReadonlyArray<Entry>;
  readonly file: EntryRef;
  readonly composing: boolean;
  readonly onShow: (file: EntryRef) => void;
  readonly onClose: () => void;
}

const usePrefetch = (projectId: string, directory: EntryRef, details: boolean) => {
  const { queryClient, queries } = useStarlight();
  return (entry: Entry) => {
    if (details) void queryClient.prefetchQuery(queries.fileDetails(projectId, directory, entry.ref));
    const presentation = presentationOf(entry);
    if (presentation === "none") return;
    void queryClient.query(queries.fileSource(projectId, directory, entry.ref)).then(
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
        if (presentation === "image" || presentation === "rendition")
          new Image().src = pictureUrl(source, presentation);
      },
      () => undefined,
    );
  };
};

export const FileViewer = ({
  projectId,
  directory,
  directoryName,
  entries,
  file,
  composing,
  onShow,
  onClose,
}: Props) => {
  const inspectorOpen = useStore(inspectorPreference) === "open";
  const files = entries.filter((entry) => entry.kind === "file");
  const sequenced = files.length > 1;
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  const index = files.findIndex(({ ref }) => ref.id === file.id && ref.source === file.source);
  const current = files[index];
  const previous = index > 0 ? files[index - 1] : undefined;
  const next = index >= 0 ? files[index + 1] : undefined;
  const prefetch = usePrefetch(projectId, directory, inspectorOpen);
  useEffect(() => {
    if (next) prefetch(next);
    if (previous) prefetch(previous);
  }, [prefetch, next, previous]);

  const [shownAt, setShownAt] = useState(index);
  if (index >= 0 && index !== shownAt) setShownAt(index);
  const recover = useEffectEvent(() => {
    const fallback = files[Math.min(shownAt, files.length - 1)];
    if (fallback) onShow(fallback.ref);
    else onClose();
  });
  const [rename, setRename] = useState<{ readonly from: string; readonly to: string } | null>(null);
  const settling =
    rename !== null &&
    (entryKey(file) !== rename.to || files.some(({ ref }) => entryKey(ref) === rename.from));
  if (rename && !settling) setRename(null);
  useEffect(() => {
    if (index < 0 && !settling) recover();
  }, [index, settling]);
  const showRenamed = (from: EntryRef, to: EntryRef) => {
    setRename({ from: entryKey(from), to: entryKey(to) });
    onShow(to);
  };

  const showPrevious = previous && (() => onShow(previous.ref));
  const showNext = next && (() => onShow(next.ref));
  useShortcuts([
    { shortcut: PREVIOUS_SHORTCUT, run: showPrevious },
    { shortcut: NEXT_SHORTCUT, run: showNext },
    { shortcut: INSPECTOR_SHORTCUT, run: toggleInspector },
  ]);

  const inspected = inspectorOpen ? current : undefined;

  return (
    <Theater.Root onClose={onClose}>
      <Theater.Header className="h-titlebar pl-traffic-lights app-drag">
        <Theater.Start className="app-no-drag">
          <Button onClick={onClose} className="max-w-48">
            <Icon icon={ArrowLeft01Icon} />
            <span className="truncate">{directoryName}</span>
          </Button>
        </Theater.Start>
        <Theater.Title>
          {current ? (
            <FileTitle
              key={entryKey(current.ref)}
              projectId={projectId}
              directory={directory}
              entry={current}
              onRenamed={(to) => showRenamed(current.ref, to)}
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
          <InspectorToggle />
          <Theater.Close />
        </Theater.End>
      </Theater.Header>
      <Theater.Body
        aside={
          inspected ? (
            <>
              <Inspector projectId={projectId} directory={directory} entry={inspected} />
              {sequenced ? (
                <FolderNavigation
                  projectId={projectId}
                  directory={directory}
                  directoryName={directoryName}
                  files={files}
                  index={index}
                  onPrevious={showPrevious}
                  onNext={showNext}
                  onShow={onShow}
                  onIntent={prefetch}
                />
              ) : null}
            </>
          ) : null
        }
      >
        <Theater.Stage>
          {current ? (
            <StatusSlot value={statusSlot}>
              <FileStage
                key={file.id}
                projectId={projectId}
                directory={directory}
                entry={current}
                composing={composing}
              />
            </StatusSlot>
          ) : null}
        </Theater.Stage>
      </Theater.Body>
    </Theater.Root>
  );
};
