import { GithubIcon } from "@hugeicons-pro/core-solid-rounded";
import {
  ArrowRight01Icon,
  Folder01Icon,
  FolderAddIcon,
  GitBranchIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import { type CandidateRepository, type EntryRef, splitPath } from "@starlight/client";
import { useStore } from "@starlight/store";
import {
  AvatarPicker,
  DialogCancel,
  dialogRow,
  dialogRows,
  Icon,
  Input,
  ItemHint,
  Prompt,
  Tooltip,
} from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { type RefObject, useId, useRef } from "react";
import { type NewProject, newProject, useChooseFolder } from "#renderer/features/projects/new-project.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { headName } from "#renderer/features/repositories/head.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const FolderPath = ({ id }: Pick<EntryRef, "id">) => {
  const { folder, name } = splitPath(id);
  return (
    <Tooltip label={id} onlyWhenCutOff>
      <div className="flex">
        <span className="truncate text-subtle">{folder}</span>
        <span className="max-w-full shrink-0 truncate">{name}</span>
      </div>
    </Tooltip>
  );
};

const repositoryLabel = ({ name, onGitHub, partial }: CandidateRepository) => {
  const label = partial ? `Part of ${name}` : onGitHub ? name : "Git";
  return onGitHub === false ? `${label}, not on GitHub` : label;
};

const Repository = ({ repository }: { readonly repository: CandidateRepository }) => {
  const { onGitHub, head } = repository;
  const label = repositoryLabel(repository);
  const detail = head ? ` · ${headName(head)}` : "";
  return (
    <Tooltip label={`${label}${detail}`} onlyWhenCutOff>
      <div className="flex items-center gap-1.5 text-sm">
        <Icon icon={onGitHub ? GithubIcon : GitBranchIcon} size={14} className="shrink-0" />
        {onGitHub ? <span className="sr-only">GitHub</span> : null}
        <span className="truncate">
          {label}
          <span className="text-subtle">{detail}</span>
        </span>
      </div>
    </Tooltip>
  );
};

interface FormProps extends NewProject {
  readonly submitRef: RefObject<HTMLButtonElement | null>;
}

const Form = ({ candidate, draft, onOpen, submitRef }: FormProps) => {
  const { folder, project, repository } = candidate;
  const { mutations } = useStarlight();
  const nameId = useId();
  const create = useMutation({
    ...mutations.createProject(),
    meta: { failure: "Couldn’t create the project" },
  });
  const chooseFolder = useChooseFolder(onOpen, () => submitRef.current?.focus());
  const named = { ...draft, name: draft.name.trim() || folder.name };

  const edit = (changes: Partial<NewProject["draft"]>) =>
    newProject.set({ candidate, draft: { ...draft, ...changes }, onOpen });
  const open = (projectId: string) => {
    newProject.set(null);
    onOpen(projectId);
  };

  return (
    <form
      className="flex flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (project) open(project.id);
        else if (!create.isPending)
          create.mutate({ draft: named, folder: folder.ref }, { onSuccess: ({ id }) => open(id) });
      }}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 p-dialog pb-4">
        <span className="text-subtle">Folder</span>
        <div className="flex min-w-0 flex-col gap-1">
          <FolderPath id={folder.ref.id} />
          {repository ? <Repository repository={repository} /> : null}
        </div>
        <label htmlFor={project ? undefined : nameId} className="leading-7 text-subtle">
          Name
        </label>
        <div className="flex min-w-0 items-center gap-2">
          {project ? (
            <>
              <ProjectAvatar project={project} size="md" />
              <span className="truncate">{project.name}</span>
            </>
          ) : (
            <>
              <AvatarPicker
                label="Change icon"
                align="start"
                value={draft.icon}
                onChange={(icon) => edit({ icon })}
              >
                <ProjectAvatar project={named} size="md" />
              </AvatarPicker>
              <Input
                id={nameId}
                value={draft.name}
                placeholder={folder.name}
                spellCheck={false}
                onChange={(event) => edit({ name: event.currentTarget.value })}
              />
            </>
          )}
        </div>
      </div>
      <div className={dialogRows}>
        <button ref={submitRef} type="submit" className={dialogRow}>
          <Icon icon={project ? ArrowRight01Icon : FolderAddIcon} />
          <span className="min-w-0 truncate">{project ? `Open “${project.name}”` : "Create project"}</span>
          {project ? <ItemHint>Already added</ItemHint> : null}
        </button>
        <button
          type="button"
          disabled={chooseFolder.pending || create.isPending}
          onClick={chooseFolder.run}
          className={dialogRow}
        >
          <Icon icon={Folder01Icon} className="text-subtle" />
          Choose another folder…
        </button>
        <DialogCancel />
      </div>
    </form>
  );
};

export const NewProjectDialog = () => {
  const opened = useStore(newProject);
  const submitRef = useRef<HTMLButtonElement>(null);
  return (
    <Prompt
      role="dialog"
      open={opened !== null}
      onOpenChange={() => newProject.set(null)}
      title="New project"
      initialFocus={submitRef}
    >
      {opened ? <Form {...opened} submitRef={submitRef} /> : null}
    </Prompt>
  );
};
