import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Button, ConfirmDialog, Icon, Item } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { createContext, type ReactNode, use, useState } from "react";
import { forgetProject } from "#renderer/features/projects/project-memory.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, discardProjectDrafts, useDraftChats } from "./chat-drafts.ts";
import { formatChats } from "./format-chats.ts";

const messageOf = (chatCount: number, draftCount: number) => {
  const message = "This can’t be undone. Your files aren’t deleted.";
  return chatCount + draftCount > 0 ? `Includes ${formatChats(chatCount, draftCount)}. ${message}` : message;
};

interface Deletion {
  readonly project: Project;
  readonly message: string;
}

const ConfirmDeleteProject = createContext<((deletion: Deletion) => void) | null>(null);

export const DeleteProjectProvider = ({ children }: { readonly children: ReactNode }) => {
  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const { mutations } = useStarlight();
  const remove = useMutation({
    ...mutations.deleteProject(),
    meta: { failure: "Couldn’t delete the project" },
    onSuccess: (deleted, projectId) => {
      for (const id of deleted) chatDraft(id).set("");
      discardProjectDrafts(projectId);
      forgetProject(projectId);
    },
  });
  const navigate = useNavigate();

  return (
    <ConfirmDeleteProject value={setDeletion}>
      {children}
      <ConfirmDialog
        open={deletion !== null}
        onOpenChange={() => setDeletion(null)}
        action="Delete project"
        subject={deletion?.project.name ?? ""}
        message={deletion?.message ?? ""}
        icon={Delete02Icon}
        onConfirm={async () => {
          if (!deletion) return;
          await navigate({ to: "/settings" });
          remove.mutate(deletion.project.id);
        }}
      />
    </ConfirmDeleteProject>
  );
};

export const DeleteProject = ({ project }: { readonly project: Project }) => {
  const confirm = use(ConfirmDeleteProject);
  if (confirm === null) throw new Error("DeleteProject needs a DeleteProjectProvider");
  const { queries } = useStarlight();
  const { data: chatCount } = useSuspenseQuery({
    ...queries.chats(),
    select: (all) => all.filter(({ projectId }) => projectId === project.id).length,
  });
  const draftCount = useDraftChats().filter(({ projectId }) => projectId === project.id).length;

  return (
    <Item.Group title="Danger zone">
      <Item.List>
        <Item.Root>
          <Item.Content>
            <Item.Title>Delete project</Item.Title>
            <Item.Description>Its chats and drafts are deleted too, but your files aren’t</Item.Description>
          </Item.Content>
          <Button
            intent="secondary"
            onClick={() => confirm({ project, message: messageOf(chatCount, draftCount) })}
          >
            <Icon icon={Delete02Icon} />
            Delete…
          </Button>
        </Item.Root>
      </Item.List>
    </Item.Group>
  );
};
