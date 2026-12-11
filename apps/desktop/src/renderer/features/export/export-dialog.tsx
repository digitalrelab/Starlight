import { entryName, type EntryRef, isValidEntryName, type Project } from "@starlight/client";
import { CopyIcon, ExportIcon, FileIcon, FolderIcon, Icon, type IconProps } from "@starlight/icons";
import { useStore } from "@starlight/store";
import {
  addToast,
  Button,
  cn,
  DialogCancel,
  DialogField,
  dialogRow,
  dialogRows,
  Input,
  Prompt,
  Select,
} from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type RefObject, useId, useRef, useState } from "react";
import { useReadChatFile } from "#renderer/features/files/fetch-file.ts";
import { FolderPicker } from "#renderer/features/files/folder-picker.tsx";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useToastSaved } from "#renderer/features/references/use-toast-saved.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { convertImage } from "#renderer/lib/convert-image.ts";
import type { ExportFormat } from "./export-formats.ts";
import { closeExport, type ExportRequest, exportRequest } from "./export-request.ts";

type ImageFormat = Extract<ExportFormat, { readonly _tag: "Image" }>;

type TextFormat = Extract<ExportFormat, { readonly _tag: "ChatHtml" | "Markup" }>;

const HTML = "text/html";

const PLAIN_VALUE = "-ml-2.5 max-w-[calc(100%+0.625rem)] justify-self-start";

const fieldIcon = (icon: IconProps["icon"]) => <Icon icon={icon} className="text-subtle" />;

interface FormProps {
  readonly request: ExportRequest;
  readonly project: Project;
  readonly submitRef: RefObject<HTMLButtonElement | null>;
}

const Form = ({ request, project, submitRef }: FormProps) => {
  const { mutations } = useStarlight();
  const nameId = useId();
  const formatId = useId();
  const toastSaved = useToastSaved();
  const readChatFile = useReadChatFile();
  const [first] = request.formats;
  const [extension, setExtension] = useState(first.extension);
  const [name, setName] = useState(request.name);
  const [picked, setPicked] = useState<EntryRef | null>(null);
  const [picking, setPicking] = useState(false);
  const newFileDirectory = useNewFileDirectory(project);
  const format = request.formats.find((candidate) => candidate.extension === extension) ?? first;
  const defaultDirectory = request.directory ?? newFileDirectory ?? project.folder.ref;
  const directory = picked ?? defaultDirectory;
  const stem = name.trim();
  const fileName = `${stem}.${format.extension}`;
  const nameOf = (ref: EntryRef) => folderNameOf(project, { ref, name: entryName(ref) });

  const readImage = async ({ chatFile, type }: ImageFormat) => {
    const image = await readChatFile(chatFile.chatId, chatFile.file);
    return image.type === type ? image : convertImage(image, { type });
  };
  const writeText = async (format: TextFormat) => {
    switch (format._tag) {
      case "ChatHtml":
        return navigator.clipboard.writeText(
          await (await readChatFile(format.chatFile.chatId, format.chatFile.file)).text(),
        );
      case "Markup":
        return navigator.clipboard.writeText(format.html);
    }
  };

  const exported = {
    onSuccess: (saved: EntryRef) => {
      closeExport(request);
      toastSaved(saved, "Exported");
    },
    meta: { failure: "Couldn’t export" },
  };
  const copied = {
    onSuccess: () => {
      closeExport(request);
      addToast({ title: "Copied" });
    },
    meta: { failure: "Couldn’t copy" },
  };
  const { mutateAsync: addFile } = useMutation(mutations.addFile(project.id, directory));
  const exportRendered = useMutation({ ...mutations.exportPage(project.id), ...exported });
  const exportSource = useMutation({ ...mutations.saveChatFile(), ...exported });
  const exportContent = useMutation({
    mutationFn: async (read: () => Promise<Blob>) => addFile({ name: fileName, content: await read() }),
    ...exported,
  });
  const copyRendered = useMutation({ ...mutations.copyPage(), ...copied });
  const copyImage = useMutation({ ...mutations.copyChatImage(), ...copied });
  const copyText = useMutation({ mutationFn: writeText, ...copied });
  const exporting = exportRendered.isPending || exportSource.isPending || exportContent.isPending;
  const copying = copyRendered.isPending || copyImage.isPending || copyText.isPending;
  const valid = stem !== "" && isValidEntryName(fileName);

  const save = () => {
    switch (format._tag) {
      case "Rendered":
        return exportRendered.mutate({ ...format.page, directory, name: fileName });
      case "ChatHtml":
      case "ChatMedia":
        return exportSource.mutate({ ...format.chatFile, name: stem, directory });
      case "Markup":
        return exportContent.mutate(async () => new Blob([format.html], { type: HTML }));
      case "Image":
        return exportContent.mutate(() => readImage(format));
    }
  };
  const copy = () => {
    switch (format._tag) {
      case "Rendered":
        return copyRendered.mutate(format.page);
      case "Image":
        return copyImage.mutate(format.chatFile);
      case "ChatHtml":
      case "Markup":
        return copyText.mutate(format);
      case "ChatMedia":
        return;
    }
  };

  return (
    <>
      <form
        className="flex flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid && !exporting && !copying) save();
        }}
      >
        <div className="flex flex-col px-dialog pt-3 pb-2.5">
          <DialogField icon={fieldIcon(format.icon)} label="Format" inputId={formatId}>
            <Select.Root value={format.extension} onValueChange={setExtension}>
              <Select.Trigger id={formatId} render={<Button className={PLAIN_VALUE} />}>
                {format.label}
              </Select.Trigger>
              <Select.Popup>
                {request.formats.map(({ extension: value, label, icon }) => (
                  <Select.Item key={value} value={value}>
                    <Icon icon={icon} className="mr-2" />
                    {label}
                  </Select.Item>
                ))}
              </Select.Popup>
            </Select.Root>
          </DialogField>
          <DialogField icon={fieldIcon(FileIcon)} label="Name" inputId={nameId}>
            <div className="-mx-2">
              <Input
                id={nameId}
                look="filled"
                value={name}
                spellCheck={false}
                onChange={(event) => setName(event.currentTarget.value)}
                end={<span className="pr-1 text-subtle">.{format.extension}</span>}
              />
            </div>
          </DialogField>
          <DialogField icon={fieldIcon(FolderIcon)} label="Folder">
            <Button className={PLAIN_VALUE} onClick={() => setPicking(true)}>
              <span className="truncate">{nameOf(directory)}</span>
            </Button>
          </DialogField>
        </div>
        <div className="mx-dialog mb-2 border-t border-default" />
        <div className={dialogRows}>
          <button
            ref={submitRef}
            type="submit"
            disabled={!valid || exporting || copying}
            className={cn(dialogRow, "disabled:text-subtlest")}
          >
            <Icon icon={ExportIcon} />
            <span className="min-w-0 truncate">
              {exporting ? "Exporting…" : valid ? `Export “${fileName}”` : "Export"}
            </span>
          </button>
          {format._tag === "ChatMedia" ? null : (
            <button
              type="button"
              disabled={exporting || copying}
              className={cn(dialogRow, "disabled:text-subtlest")}
              onClick={copy}
            >
              <Icon icon={CopyIcon} className="text-subtle" />
              {copying ? "Copying…" : "Copy"}
            </button>
          )}
          <DialogCancel />
        </div>
      </form>
      <FolderPicker
        project={project}
        label="Export to…"
        defaultName={nameOf(defaultDirectory)}
        picked={picked && { entry: { ref: picked, name: nameOf(picked) }, folders: [], missing: false }}
        open={picking}
        onOpenChange={setPicking}
        onPick={setPicked}
      />
    </>
  );
};

export const ExportDialog = () => {
  const { queries } = useStarlight();
  const request = useStore(exportRequest);
  const submitRef = useRef<HTMLButtonElement>(null);
  const { data: project } = useQuery({ ...queries.project(request?.projectId ?? ""), enabled: !!request });
  return (
    <Prompt
      role="dialog"
      open={request !== null && project !== undefined}
      onOpenChange={() => exportRequest.set(null)}
      title="Export"
      initialFocus={submitRef}
    >
      {request && project ? <Form request={request} project={project} submitRef={submitRef} /> : null}
    </Prompt>
  );
};
