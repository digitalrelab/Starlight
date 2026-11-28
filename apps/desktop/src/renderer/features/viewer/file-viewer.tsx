import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Entry, EntryRef } from "@starlight/client";
import { PLAYER_ATTRIBUTE } from "@starlight/media-player";
import { Button, Icon, Theater } from "@starlight/ui";
import { type KeyboardEvent, useEffect, useEffectEvent, useState } from "react";
import { KindIcon, itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { Inspector } from "#renderer/features/inspector/inspector.tsx";
import {
  INSPECTOR_KEY,
  InspectorToggle,
  inspectorPreference,
  toggleInspector,
} from "#renderer/features/inspector/inspector-toggle.tsx";
import { useStore } from "#renderer/lib/store.ts";
import { isTextEntry } from "#renderer/lib/text-entry.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { FileStage } from "./file-stage.tsx";
import { fileBytes } from "#renderer/features/files/file-bytes.ts";
import { fileIsText } from "#renderer/features/files/file-is-text.ts";
import { loadCodeEditor, loadDocumentEditor } from "./editors.ts";
import { NEXT_KEY, Pager, PREVIOUS_KEY } from "./pager.tsx";
import { pictureUrl, presentationOf } from "./presentation.ts";
import { StatusSlot } from "./status-slot.ts";
import { UpNext } from "./up-next.tsx";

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

const isKeyConsumed = (event: KeyboardEvent) =>
  event.defaultPrevented ||
  event.altKey ||
  event.ctrlKey ||
  event.metaKey ||
  event.shiftKey ||
  isTextEntry(event.target) ||
  (event.target instanceof HTMLElement && event.target.closest(`[${PLAYER_ATTRIBUTE}]`) !== null);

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
          if (presentation === "image" || presentation === "preview")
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
  const inspectorOpen = useStore(inspectorPreference) === "open";
  const files = entries.filter((entry) => entry.kind === "file");
  const sequenced = files.length > 1;
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  const index = files.findIndex(({ ref }) => ref.id === file.id && ref.source === file.source);
  const current = files[index];
  const previous = index > 0 ? files[index - 1] : undefined;
  const next = index >= 0 ? files[index + 1] : undefined;
  usePrefetch(projectId, directory, previous, next, inspectorOpen);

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
  const keys: Readonly<Record<string, (() => void) | undefined>> = {
    [PREVIOUS_KEY]: showPrevious,
    [NEXT_KEY]: showNext,
    [INSPECTOR_KEY]: toggleInspector,
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const run = keys[event.key];
    if (!run || isKeyConsumed(event)) return;
    event.preventDefault();
    run();
  };

  const inspected = inspectorOpen ? current : undefined;

  return (
    <Theater.Root onClose={onClose} onKeyDown={onKeyDown}>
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
                <UpNext
                  projectId={projectId}
                  directory={directory}
                  directoryName={directoryName}
                  files={files}
                  index={index}
                  pager={<Pager onPrevious={showPrevious} onNext={showNext} size="sm" />}
                  onShow={onShow}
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
