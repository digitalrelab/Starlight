import { type Entry, type EntryRef, type FileDocument, type FileSource } from "@starlight/client";
import type { EditorProps } from "@starlight/editor";
import { ScrollArea, useShortcuts } from "@starlight/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type ReactNode, Suspense, useEffect, useState } from "react";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { FileSessionBanner } from "#renderer/features/files/file-session-banner.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { UnsavedDot } from "#renderer/features/files/unsaved-dot.tsx";
import { fileIsText } from "#renderer/features/files/file-is-text.ts";
import { useFileSession } from "#renderer/features/files/use-file-session.ts";
import { useFileSource } from "#renderer/features/files/use-file-source.ts";
import { CodeEditor, DocumentEditor } from "./editors.ts";
import { Audio, Notice, Picture, Video } from "./media.tsx";
import { Pdf } from "./pdf.tsx";
import { coverUrl, pictureUrl, presentationOf } from "./presentation.ts";
import { StatusSlot } from "./status-slot.ts";

const SAVE_SHORTCUT = ["Meta", "S"];

type Editing = ReturnType<typeof useFileSession>;

interface FileProps {
  readonly projectId: string;
  readonly entry: Entry;
  readonly source: FileSource;
  readonly editing: Editing;
  readonly composing: boolean;
}

type BoundEditorProps = Pick<EditorProps, "value" | "editable" | "autoFocus" | "onChange" | "className">;

interface DocumentFileProps extends FileProps {
  readonly children: (editor: BoundEditorProps) => ReactNode;
}

interface OpenDocumentProps extends Pick<DocumentFileProps, "composing" | "children"> {
  readonly session: Editing["session"];
  readonly document: FileDocument<string>;
}

const OpenDocument = ({ session, document, composing, children }: OpenDocumentProps) => {
  const [opened] = useState(() => ({ document, value: session.current() ?? document.value }));
  return children({
    value: document === opened.document ? opened.value : document.value,
    editable: document.editable,
    autoFocus: composing && document.editable,
    onChange: session.edit,
    className: "flex-1",
  });
};

const DocumentFile = ({ entry, source, editing, composing, children }: DocumentFileProps) => {
  const { session, document, status } = editing;
  useEffect(() => session.receive(source), [session, source]);
  if (!document)
    return status === "failed" ? <Notice kind={itemKindOf(entry)}>Can’t open this file</Notice> : null;
  return (
    <ScrollArea className="h-full" contentClassName="flex min-h-full flex-col">
      <Suspense key={document.revision} fallback={null}>
        <OpenDocument session={session} document={document} composing={composing}>
          {children}
        </OpenDocument>
      </Suspense>
    </ScrollArea>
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
  const isText = useQuery({ ...fileIsText(props.source), placeholderData: keepPreviousData });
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

const FileContent = ({
  projectId,
  directory,
  entry,
  editing,
  composing,
}: Props & { readonly editing: Editing }) => {
  const presentation = presentationOf(entry);
  const { source, isError } = useFileSource(projectId, directory, entry, presentation !== "none");
  if (presentation === "none") return <Notice kind={itemKindOf(entry)}>No preview available</Notice>;
  if (!source) return isError ? <Notice kind={itemKindOf(entry)}>Can’t open this file</Notice> : null;
  if (presentation === "video") return <Video source={source} autoPlay hasPageShortcuts />;
  if (presentation === "audio")
    return <Audio source={source} cover={coverUrl(source)} autoPlay hasPageShortcuts />;
  if (presentation === "pdf") return <Pdf source={source} />;
  if (presentation === "markdown")
    return (
      <MarkdownFile
        projectId={projectId}
        directory={directory}
        entry={entry}
        source={source}
        editing={editing}
        composing={composing}
      />
    );
  if (presentation === "text")
    return (
      <TextFile projectId={projectId} entry={entry} source={source} editing={editing} composing={composing} />
    );
  return <Picture name={entry.name} source={source} url={pictureUrl(source, presentation)} />;
};

export const FileStage = (props: Props) => {
  const { projectId, entry } = props;
  const editing = useFileSession(projectId, entry);
  const { session, document, status, unsaved } = editing;
  useShortcuts([{ shortcut: SAVE_SHORTCUT, run: session.saveNow }]);
  return (
    <>
      {document ? <FileSessionBanner status={status} session={session} /> : null}
      <StatusSlot.Fill>
        <span
          data-unsaved={unsaved ? "" : undefined}
          className="hidden shrink-0 transition-[display] transition-discrete delay-1000 data-unsaved:flex data-unsaved:delay-0"
        >
          <UnsavedDot />
        </span>
      </StatusSlot.Fill>
      <FileContent key={splitName(entry).extension.toLowerCase()} {...props} editing={editing} />
    </>
  );
};
