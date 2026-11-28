import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Entry, EntryRef } from "@starlight/client";
import { Button, Icon, IconButton, Theater, useShortcuts } from "@starlight/ui";
import { useEffect, useEffectEvent, useState } from "react";
import { KindIcon, itemKindOf } from "#renderer/features/files/kind-icon.tsx";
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
import { fileBytes } from "#renderer/features/files/file-bytes.ts";
import { fileIsText } from "#renderer/features/files/file-is-text.ts";
import { loadCodeEditor, loadDocumentEditor } from "./editors.ts";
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

const PREVIOUS_SHORTCUT = ["ArrowLeft"];
const NEXT_SHORTCUT = ["ArrowRight"];

const usePrefetch = (
  projectId: string,
  directory: EntryRef,
  previous: Entry | undefined,
  next: Entry | undefined,
  details: boolean,
) => {
  const { queryClient, queries } = useStarlight();
  useEffect(() => {
    for (const entry of [next, previous]) {
      if (!entry) continue;
      if (details) void queryClient.prefetchQuery(queries.fileDetails(projectId, directory, entry.ref));
      const presentation = presentationOf(entry);
      if (presentation === "none") continue;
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
    }
  }, [queryClient, queries, projectId, directory, previous, next, details]);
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
  const inspector = useStore(inspectorPreference);
  const files = entries.filter((entry) => entry.kind === "file");
  const sequenced = files.length > 1;
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  const index = files.findIndex(({ ref }) => ref.id === file.id && ref.source === file.source);
  const current = files[index];
  const previous = index > 0 ? files[index - 1] : undefined;
  const next = index >= 0 ? files[index + 1] : undefined;
  usePrefetch(projectId, directory, previous, next, inspector === "open");

  const [shownAt, setShownAt] = useState(index);
  if (index >= 0 && index !== shownAt) setShownAt(index);
  const recover = useEffectEvent(() => {
    const fallback = files[Math.min(shownAt, files.length - 1)];
    if (fallback) onShow(fallback.ref);
    else onClose();
  });
  useEffect(() => {
    if (index < 0) recover();
  }, [index]);

  const showPrevious = previous && (() => onShow(previous.ref));
  const showNext = next && (() => onShow(next.ref));
  useShortcuts([
    { shortcut: PREVIOUS_SHORTCUT, run: showPrevious },
    { shortcut: NEXT_SHORTCUT, run: showNext },
    { shortcut: INSPECTOR_SHORTCUT, run: toggleInspector },
  ]);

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
            <>
              <KindIcon kind={itemKindOf(current)} />
              <span className="truncate">{current.name}</span>
            </>
          ) : null}
          <span ref={setStatusSlot} className="flex shrink-0 items-center empty:hidden" />
        </Theater.Title>
        <Theater.End className="app-no-drag">
          {sequenced ? (
            <>
              <IconButton
                label="Previous"
                icon={ArrowLeft01Icon}
                shortcut={PREVIOUS_SHORTCUT}
                disabled={!showPrevious}
                onClick={showPrevious}
              />
              <IconButton
                label="Next"
                icon={ArrowRight01Icon}
                shortcut={NEXT_SHORTCUT}
                disabled={!showNext}
                onClick={showNext}
              />
              <Theater.Separator />
            </>
          ) : null}
          <InspectorToggle />
          <Theater.Close />
        </Theater.End>
      </Theater.Header>
      <Theater.Body
        aside={
          current && inspector === "open" ? (
            <Inspector projectId={projectId} directory={directory} entry={current} />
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
