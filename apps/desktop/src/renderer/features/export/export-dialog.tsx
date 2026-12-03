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
import { type ChatFile, type ExportRequest, exportRequest } from "./export-request.ts";

type Format = PageFormat | "html";

type Choice = { readonly format: PageFormat } | { readonly format: "html"; readonly chatFile: ChatFile };

const LABELS: Record<Format, string> = { png: "Image", pdf: "PDF", html: "HTML" };

const FIRST: Choice = { format: "png" };

const RENDERED: ReadonlyArray<Choice> = [FIRST, { format: "pdf" }];

const choicesOf = (chatFile: ChatFile | null): ReadonlyArray<Choice> =>
  chatFile ? [...RENDERED, { format: "html", chatFile }] : RENDERED;

const copyText = async (token: string) => {
  const response = await fetch(fileUrl(token));
  await navigator.clipboard.writeText(await response.text());
};

interface FormProps {
  readonly request: ExportRequest;
  readonly project: Project;
  readonly submitRef: RefObject<HTMLButtonElement | null>;
  readonly onClose: () => void;
}

const Form = ({ request, project, submitRef, onClose }: FormProps) => {
  const { mutations } = useStarlight();
  const nameId = useId();
  const toastSaved = useToastSaved();
  const choices = choicesOf(request.chatFile);
  const [format, setFormat] = useState<Format>(FIRST.format);
  const [name, setName] = useState(request.name);
  const [picked, setPicked] = useState<EntryRef | null>(null);
  const [picking, setPicking] = useState(false);
  const fallback = useNewFileDirectory(project);
  const choice = choices.find((candidate) => candidate.format === format) ?? FIRST;
  const defaultFolder = request.folder ?? fallback;
  const folder = picked ?? defaultFolder;
  const stem = name.trim();
  const fileName = `${stem}.${choice.format}`;
  const nameOf = (ref: EntryRef) => folderNameOf(project, { ref, name: entryName(ref) });

  const { mutateAsync: renderPage } = useMutation(mutations.exportPage(project.id));
  const { mutateAsync: saveChatFile } = useMutation(mutations.saveChatFile());
  const { mutateAsync: copyPage } = useMutation(mutations.copyPage());

  const save = useMutation({
    mutationFn: (directory: EntryRef) =>
      choice.format === "html"
        ? saveChatFile({ ...choice.chatFile, name: stem, directory })
        : renderPage({ ...request.page, format: choice.format, directory, name: fileName }),
    onSuccess: (saved) => {
      onClose();
      toastSaved(saved, "Exported");
    },
    meta: { failure: "Couldn’t export" },
  });
  const copy = useMutation({
    mutationFn: () =>
      choice.format === "html"
        ? copyText(request.page.token)
        : copyPage({ ...request.page, format: choice.format }),
    onSuccess: () => {
      onClose();
      addToast({ title: `${LABELS[choice.format]} copied` });
    },
    meta: { failure: "Couldn’t copy" },
  });
  const busy = save.isPending || copy.isPending;
  const named = stem !== "" && isValidEntryName(fileName);

  return (
    <>
      <form
        className="flex flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          if (folder && named && !busy) save.mutate(folder);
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
              <span className="truncate">{folder ? nameOf(folder) : project.name}</span>
            </button>
          </DialogField>
        </div>
        <div className="mx-dialog mb-2 border-t border-default" />
        <div className={dialogRows}>
          <button
            ref={submitRef}
            type="submit"
            disabled={!named || busy}
            className={cn(dialogRow, "disabled:text-subtlest")}
          >
            <Icon icon={ExportIcon} />
            <span className="min-w-0 truncate">
              {save.isPending ? "Exporting…" : named ? `Export “${fileName}”` : "Export"}
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            className={cn(dialogRow, "disabled:text-subtlest")}
            onClick={() => copy.mutate()}
          >
            <Icon icon={CopyIcon} className="text-subtle" />
            {copy.isPending ? "Copying…" : "Copy"}
          </button>
          <DialogCancel />
        </div>
      </form>
      {defaultFolder ? (
        <FolderPicker
          project={project}
          label="Export to…"
          defaultName={nameOf(defaultFolder)}
          picked={picked && { entry: { ref: picked, name: nameOf(picked) }, folders: [], missing: false }}
          open={picking}
          onOpenChange={setPicking}
          onPick={setPicked}
        />
      ) : null}
    </>
  );
};

export const ExportDialog = () => {
  const { queries } = useStarlight();
  const request = useStore(exportRequest);
  const submitRef = useRef<HTMLButtonElement>(null);
  const { data: project } = useQuery({ ...queries.project(request?.projectId ?? ""), enabled: !!request });
  const close = () => exportRequest.set(null);
  return (
    <Prompt
      role="dialog"
      open={request !== null && project !== undefined}
      onOpenChange={close}
      title="Export"
      initialFocus={submitRef}
    >
      {request && project ? (
        <Form request={request} project={project} submitRef={submitRef} onClose={close} />
      ) : null}
    </Prompt>
  );
};
