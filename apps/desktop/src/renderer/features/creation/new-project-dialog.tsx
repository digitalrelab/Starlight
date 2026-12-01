import { GithubIcon } from "@hugeicons-pro/core-solid-rounded";
import { ArrowRight01Icon, Folder01Icon, FolderAddIcon } from "@hugeicons-pro/core-stroke-rounded";
import { useStore } from "@starlight/store";
import {
  AvatarPicker,
  DialogCancel,
  dialogRow,
  dialogRows,
  Icon,
  Input,
  Item,
  Prompt,
  Tooltip,
} from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { type ReactNode, type RefObject, useId, useRef } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { Location } from "#renderer/features/files/location.tsx";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import {
  editProjectDraft,
  type ProjectSetup,
  projectSetup,
  setUpProject,
  useChooseFolder,
} from "#renderer/features/projects/project-setup.ts";
import { GitIcon } from "#renderer/features/settings/git-icon.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface FieldProps {
  readonly icon: ReactNode;
  readonly label: string;
  readonly inputId?: string;
  readonly children: ReactNode;
}

const Field = ({ icon, label, inputId, children }: FieldProps) => (
  <div className="grid h-9 grid-cols-[1rem_3.75rem_minmax(0,1fr)] items-center gap-3">
    <div className="flex justify-center">{icon}</div>
    <Item.Title htmlFor={inputId} className="text-subtle">
      {label}
    </Item.Title>
    {children}
  </div>
);

const Value = ({ children }: { readonly children: string }) => (
  <Tooltip label={children} onlyWhenCutOff>
    <div className="truncate">{children}</div>
  </Tooltip>
);

const isOpen = () => projectSetup.get() !== null;

interface FormProps extends ProjectSetup {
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
  const chooseFolder = useChooseFolder((chosen) => {
    if (!isOpen()) return;
    setUpProject(chosen, onOpen);
    submitRef.current?.focus();
  });
  const canAct = () => isOpen() && !create.isPending && !chooseFolder.pending;
  const named = { ...draft, name: draft.name.trim() || folder.name };

  const open = (projectId: string) => {
    if (!isOpen()) return;
    projectSetup.set(null);
    onOpen(projectId);
  };

  return (
    <form
      className="flex flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canAct()) return;
        if (project) open(project.id);
        else create.mutate(named, { onSuccess: ({ id }) => open(id) });
      }}
    >
      <div className="px-dialog pt-3 pb-2.5">
        <Field icon={<KindIcon kind="folder" />} label="Folder">
          <Tooltip label={folder.ref.id} onlyWhenCutOff>
            <div className="flex items-center justify-between gap-4">
              <span className="max-w-2/3 shrink-0 truncate">{folder.name}</span>
              <div className="min-w-0">
                <Location path={folder.ref.id} />
              </div>
            </div>
          </Tooltip>
        </Field>
        {repository ? (
          <Field
            icon={<Icon icon={repository.onGitHub ? GithubIcon : GitIcon} />}
            label={repository.onGitHub ? "GitHub" : "Git"}
          >
            <Value>{repository.name}</Value>
          </Field>
        ) : null}
        {project ? (
          <Field icon={<ProjectAvatar project={project} size="md" />} label="Project">
            <Value>{project.name}</Value>
          </Field>
        ) : (
          <Field
            icon={
              <AvatarPicker
                label="Change icon"
                align="start"
                value={draft.icon}
                onChange={(icon) => editProjectDraft({ icon })}
              >
                <ProjectAvatar project={named} size="md" />
              </AvatarPicker>
            }
            label="Name"
            inputId={nameId}
          >
            <div className="-mx-2">
              <Input
                id={nameId}
                look="filled"
                value={draft.name}
                placeholder={folder.name}
                spellCheck={false}
                onChange={(event) => editProjectDraft({ name: event.currentTarget.value })}
              />
            </div>
          </Field>
        )}
      </div>
      <div className="mx-dialog mb-2 border-t border-default" />
      <div className={dialogRows}>
        <button ref={submitRef} type="submit" className={dialogRow}>
          <Icon icon={project ? ArrowRight01Icon : FolderAddIcon} />
          {project ? "Open project" : "Create project"}
        </button>
        <button
          type="button"
          onClick={() => {
            if (canAct()) chooseFolder.run();
          }}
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
  const setup = useStore(projectSetup);
  const submitRef = useRef<HTMLButtonElement>(null);
  return (
    <Prompt
      role="dialog"
      open={setup !== null}
      onOpenChange={() => projectSetup.set(null)}
      title="New project"
      initialFocus={submitRef}
    >
      {setup ? <Form {...setup} submitRef={submitRef} /> : null}
    </Prompt>
  );
};
