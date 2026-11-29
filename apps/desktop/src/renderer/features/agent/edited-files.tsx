import { type ChatMessage, type EditedFile, entryKey, type EntryRef } from "@starlight/client";
import { PanelCard } from "@starlight/ui";
import { itemKindOf, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { formatCount } from "#renderer/lib/format.ts";
import { editedFilesIn } from "./edited-files-in.ts";
import { LineCounts } from "./line-counts.tsx";
import { useTranscriptPanel } from "./use-transcript-panel.ts";

const totalOf = (files: ReadonlyArray<EditedFile>) => ({
  added: files.reduce((total, { added }) => total + added, 0),
  removed: files.reduce((total, { removed }) => total + removed, 0),
});

interface FileRowProps {
  readonly file: EditedFile;
  readonly onOpen: () => void;
}

const FileRow = ({ file, onOpen }: FileRowProps) => {
  const split = file.path.lastIndexOf("/");
  const name = file.path.slice(split + 1);
  return (
    <button
      type="button"
      title={file.path}
      className="flex h-8 w-full items-center gap-2 rounded-md px-1.5 text-left focus-ring highlighted:bg-neutral-subtle-hovered"
      onClick={onOpen}
    >
      <KindIcon kind={itemKindOf({ kind: "file", name })} />
      <span className="min-w-0 truncate">{name}</span>
      <span className="mr-auto min-w-0 shrink-1000 truncate text-sm text-subtlest">
        {file.path.slice(0, Math.max(split, 0))}
      </span>
      <LineCounts {...file} />
    </button>
  );
};

interface Props {
  readonly messageId: string;
  readonly files: ReadonlyArray<EditedFile>;
  readonly onOpen: (messageId: string, file: EntryRef) => void;
}

const FilesCard = ({ messageId, files, onOpen }: Props) => {
  const panel = useTranscriptPanel(`${messageId}-edits`);
  return (
    <div className="mt-4">
      <PanelCard
        title={`Edited ${formatCount(files.length, "file")}`}
        aside={
          <span className="px-1.5">
            <LineCounts {...totalOf(files)} />
          </span>
        }
        {...panel}
      >
        <div className="px-1.5 pb-1.5">
          {files.map((file) => (
            <FileRow key={entryKey(file.ref)} file={file} onOpen={() => onOpen(messageId, file.ref)} />
          ))}
        </div>
      </PanelCard>
    </div>
  );
};

interface EditedFilesProps extends Pick<Props, "onOpen"> {
  readonly message: Pick<ChatMessage, "id" | "parts">;
}

export const EditedFiles = ({ message: { id, parts }, onOpen }: EditedFilesProps) => {
  const files = editedFilesIn(parts);
  return files.length > 0 ? <FilesCard messageId={id} files={files} onOpen={onOpen} /> : null;
};
