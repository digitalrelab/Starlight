import type { Entry, EntryRef } from "@starlight/client";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { fileBytes } from "#renderer/features/files/file-bytes.ts";
import { fileIsText } from "#renderer/features/files/file-is-text.ts";
import { inspectorPanel } from "#renderer/features/inspector/inspector-toggle.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { usePanel } from "#renderer/lib/panel.ts";
import { loadCodeEditor, loadDocumentEditor } from "./editors.ts";
import { loadPdfViewer } from "./pdf-viewer.ts";
import { isPicture, pictureUrl, presentationOf } from "./presentation.ts";

export const usePrefetchEntry = () => {
  const { queryClient, queries } = useStarlight();
  const details = usePanel(inspectorPanel).open;
  return (projectId: string, directory: EntryRef, entry: Entry) => {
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

export const usePrefetchListedFile = (projectId: string | undefined, trailOf: TrailOf) => {
  const prefetchEntry = usePrefetchEntry();
  return (entry: Entry) => {
    const directory = trailOf(entry).at(-1)?.ref;
    if (entry.kind === "file" && projectId && directory) prefetchEntry(projectId, directory, entry);
  };
};
