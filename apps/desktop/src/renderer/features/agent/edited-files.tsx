import {
  type ChatMessage,
  type EditedFile,
  entryKey,
  entryName,
  entryReference,
  fileKindOf,
  sumLineTotals,
} from "@starlight/client";
import { cn, ListTooltip, PanelCard, rowStyle } from "@starlight/ui";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import type { ChatEditsItem } from "#renderer/features/navigation/opened-item.ts";
import { linkedReferenceProps } from "#renderer/features/references/linked-references.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { editedFilesIn } from "./edited-files-in.ts";
import { useTranscriptPanel } from "./use-transcript-panel.ts";

interface FileRowProps {
  readonly file: EditedFile;
  readonly onOpen: () => void;
}

const FileRow = ({ file, onOpen }: FileRowProps) => {
  const name = entryName(file.ref);
  return (
    <button
      {...linkedReferenceProps(entryReference(file.ref))}
      type="button"
      data-tooltip={file.path}
      className={cn(
        rowStyle(),
        "w-full text-left focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered",
      )}
      onClick={onOpen}
    >
      <KindIcon kind={fileKindOf(name)} />
      <span className="min-w-0 truncate">{name}</span>
      <span className="mr-auto min-w-0 shrink-1000 truncate text-sm text-subtlest">
        {file.path.slice(0, -name.length - 1)}
      </span>
      <LineCounts {...file} />
    </button>
  );
};

interface OpenProps {
  readonly onOpen: (item: ChatEditsItem) => void;
}

interface CardProps extends OpenProps {
  readonly messageId: string;
  readonly files: ReadonlyArray<EditedFile>;
}

const FilesCard = ({ messageId, files, onOpen }: CardProps) => {
  const panel = useTranscriptPanel(`${messageId}-edits`);
  return (
    <PanelCard
      title={`Edited ${formatCount(files.length, "file")}`}
      aside={
        <span className="px-1">
          <LineCounts {...sumLineTotals(files)} />
        </span>
      }
      className="-mx-chat-gutter mt-chat-tight px-3"
      {...panel}
    >
      <ListTooltip onlyWhenCutOff>
        {files.map((file) => (
          <FileRow
            key={entryKey(file.ref)}
            file={file}
            onOpen={() => onOpen({ _tag: "Edits", messageId, ref: file.ref })}
          />
        ))}
      </ListTooltip>
    </PanelCard>
  );
};

interface Props extends OpenProps {
  readonly message: Pick<ChatMessage, "id" | "parts">;
}

export const EditedFiles = ({ message: { id, parts }, onOpen }: Props) => {
  const files = editedFilesIn(parts);
  return files.length > 0 ? <FilesCard messageId={id} files={files} onOpen={onOpen} /> : null;
};
