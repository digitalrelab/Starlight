import { type Entry, type EntryRef, type FileSource, textCodec } from "@starlight/client";
import type { EditorProps } from "@starlight/editor";
import { ScrollArea } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, Suspense } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { FileSessionBanner } from "#renderer/features/files/file-session-banner.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { UnsavedDot } from "#renderer/features/files/unsaved-dot.tsx";
import { fileIsText } from "#renderer/features/files/file-is-text.ts";
import { useFileSession } from "#renderer/features/files/use-file-session.ts";
import { CodeEditor, DocumentEditor } from "./editors.ts";
import { Audio, Notice, Picture, Video } from "./media.tsx";
import { Pdf } from "./pdf.tsx";
import { coverUrl, pictureUrl, presentationOf } from "./presentation.ts";
import { StatusSlot } from "./status-slot.ts";

interface FileProps {
  readonly projectId: string;
  readonly entry: Entry;
  readonly source: FileSource;
  readonly composing: boolean;
}

type BoundEditorProps = Pick<EditorProps, "value" | "editable" | "autoFocus" | "onChange" | "className">;

interface DocumentFileProps extends FileProps {
  readonly children: (editor: BoundEditorProps) => ReactNode;
}

const DocumentFile = ({ projectId, entry, source, composing, children }: DocumentFileProps) => {
  const { session, document, status, unsaved } = useFileSession(projectId, entry.ref, source, textCodec);
  if (!document)
    return status === "failed" ? <Notice kind={itemKindOf(entry)}>Can’t open this file</Notice> : null;
  return (
    <>
      <FileSessionBanner status={status} session={session} />
      <StatusSlot.Fill>{unsaved ? <UnsavedDot /> : null}</StatusSlot.Fill>
      <ScrollArea className="h-full" contentClassName="flex min-h-full flex-col">
        <Suspense key={document.revision} fallback={null}>
          {children({
            value: document.value,
            editable: document.editable,
            autoFocus: composing && document.editable,
            onChange: session.edit,
            className: "flex-1",
          })}
        </Suspense>
      </ScrollArea>
    </>
  );
};

const MarkdownFile = ({ directory, ...props }: FileProps & { readonly directory: EntryRef }) => (
  <DocumentFile {...props}>
    {(editor) => (
      <DocumentEditor
        {...editor}
        projectId={props.projectId}
        directory={directory}
        file={props.entry.ref}
        label={props.entry.name}
      />
    )}
  </DocumentFile>
);

const TextFile = (props: FileProps) => {
  const isText = useQuery(fileIsText(props.source));
  if (isText.isError) return <Notice kind={itemKindOf(props.entry)}>Can’t open this file</Notice>;
  if (isText.data === false) return <Notice kind={itemKindOf(props.entry)}>No preview available</Notice>;
  if (!isText.data) return null;
  return (
    <DocumentFile {...props}>
      {(editor) => <CodeEditor {...editor} fileName={props.entry.name} />}
    </DocumentFile>
  );
};

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
  readonly composing: boolean;
}

export const FileStage = ({ projectId, directory, entry, composing }: Props) => {
  const { queries } = useStarlight();
  const presentation = presentationOf(entry);
  const source = useQuery({
    ...queries.fileSource(projectId, directory, entry.ref),
    enabled: presentation !== "none",
  });
  if (presentation === "none") return <Notice kind={itemKindOf(entry)}>No preview available</Notice>;
  if (source.isError) return <Notice kind={itemKindOf(entry)}>Can’t open this file</Notice>;
  if (!source.data) return null;
  if (presentation === "video") return <Video source={source.data} autoPlay hasPageShortcuts />;
  if (presentation === "audio")
    return <Audio source={source.data} cover={coverUrl(source.data)} autoPlay hasPageShortcuts />;
  if (presentation === "pdf") return <Pdf source={source.data} />;
  if (presentation === "markdown")
    return (
      <MarkdownFile
        projectId={projectId}
        directory={directory}
        entry={entry}
        source={source.data}
        composing={composing}
      />
    );
  if (presentation === "text")
    return <TextFile projectId={projectId} entry={entry} source={source.data} composing={composing} />;
  return <Picture name={entry.name} source={source.data} url={pictureUrl(source.data, presentation)} />;
};
