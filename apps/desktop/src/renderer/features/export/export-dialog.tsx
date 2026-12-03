import { entryName, type EntryRef, isValidEntryName, type PageFormat, type Project } from "@starlight/client";
import { CopyIcon, ExportIcon, FileIcon, Icon, LayersIcon } from "@starlight/icons";
import { useStore } from "@starlight/store";
import {
  addToast,
  cn,
  DialogCancel,
  DialogField,
  dialogRow,
  dialogRows,
  Input,
  Prompt,
  SegmentedControl,
  SegmentedControlItem,
} from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type RefObject, useId, useRef, useState } from "react";
import { FolderPicker } from "#renderer/features/files/folder-picker.tsx";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useToastSaved } from "#renderer/features/references/use-toast-saved.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";
import { type ChatFile, closeExport, type ExportRequest, exportRequest } from "./export-request.ts";

type Format = PageFormat | "html";

type Choice = { readonly format: PageFormat } | { readonly format: "html"; readonly chatFile: ChatFile };

const LABELS: Record<Format, string> = { png: "Image", pdf: "PDF", html: "HTML" };

const IMAGE: Choice = { format: "png" };

const RENDERED: ReadonlyArray<Choice> = [IMAGE, { format: "pdf" }];

const choicesOf = (chatFile: ChatFile | null): ReadonlyArray<Choice> =>
  chatFile ? [...RENDERED, { format: "html", chatFile }] : RENDERED;

const copyText = async (token: string) => {
  const response = await fetch(fileUrl(token));
  if (!response.ok) throw new Error("The page can’t be read.");
  await navigator.clipboard.writeText(await response.text());
};

interface FormProps {
  readonly request: ExportRequest;
  readonly project: Project;
  readonly submitRef: RefObject<HTMLButtonElement | null>;
}

const Form = ({ request, project, submitRef }: FormProps) => {
  const { mutations } = useStarlight();
  const nameId = useId();
  const toastSaved = useToastSaved();
  const choices = choicesOf(request.chatFile);
  const [format, setFormat] = useState<Format>(IMAGE.format);
  const [name, setName] = useState(request.name);
  const [picked, setPicked] = useState<EntryRef | null>(null);
  const [picking, setPicking] = useState(false);
  const newFileDirectory = useNewFileDirectory(project);
  const choice = choices.find((candidate) => candidate.format === format) ?? IMAGE;
  const defaultDirectory = request.directory ?? newFileDirectory ?? project.folder.ref;
  const directory = picked ?? defaultDirectory;
  const stem = name.trim();
  const fileName = `${stem}.${choice.format}`;
  const nameOf = (ref: EntryRef) => folderNameOf(project, { ref, name: entryName(ref) });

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
      addToast({ title: `${LABELS[choice.format]} copied` });
    },
    meta: { failure: "Couldn’t copy" },
  };
  const exportRendered = useMutation({ ...mutations.exportPage(project.id), ...exported });
  const exportHtml = useMutation({ ...mutations.saveChatFile(), ...exported });
  const copyRendered = useMutation({ ...mutations.copyPage(), ...copied });
  const copyHtml = useMutation({ mutationFn: copyText, ...copied });
  const exporting = exportRendered.isPending || exportHtml.isPending;
  const copying = copyRendered.isPending || copyHtml.isPending;
  const valid = stem !== "" && isValidEntryName(fileName);

  const save = () =>
    choice.format === "html"
      ? exportHtml.mutate({ ...choice.chatFile, name: stem, directory })
      : exportRendered.mutate({ ...request.page, format: choice.format, directory, name: fileName });
  const copy = () =>
    choice.format === "html"
      ? copyHtml.mutate(request.page.token)
      : copyRendered.mutate({ ...request.page, format: choice.format });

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
          <DialogField icon={<Icon icon={LayersIcon} />} label="Format">
            <SegmentedControl<Format>
              aria-label="Format"
              className="w-full"
              value={choice.format}
              onValueChange={setFormat}
            >
              {choices.map(({ format: value }) => (
                <SegmentedControlItem key={value} value={value} label={LABELS[value]} />
              ))}
            </SegmentedControl>
          </DialogField>
          <DialogField icon={<Icon icon={FileIcon} />} label="Name" inputId={nameId}>
            <Input
              id={nameId}
              look="filled"
              value={name}
              spellCheck={false}
              onChange={(event) => setName(event.currentTarget.value)}
              end={<span className="pr-1 text-subtle">.{choice.format}</span>}
            />
          </DialogField>
          <DialogField icon={<KindIcon kind="folder" />} label="Folder">
            <button
              type="button"
              className="flex h-control w-full min-w-0 items-center rounded-md bg-neutral px-2 text-left focus-ring highlighted:wash-neutral-subtle-hovered"
              onClick={() => setPicking(true)}
            >
              <span className="truncate">{nameOf(directory)}</span>
            </button>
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
          <button
            type="button"
            disabled={exporting || copying}
            className={cn(dialogRow, "disabled:text-subtlest")}
            onClick={copy}
          >
            <Icon icon={CopyIcon} className="text-subtle" />
            {copying ? "Copying…" : "Copy"}
          </button>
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
