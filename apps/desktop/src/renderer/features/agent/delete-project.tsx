import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Button, ConfirmDialog, Icon, Item } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { forgetProject } from "#renderer/features/projects/project-memory.ts";
import { useToastKeptCopies, useUnsavedCopies } from "#renderer/features/worktrees/use-unsaved-copies.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, discardProjectDrafts, useDraftChats } from "./chat-drafts.ts";
import { formatChats } from "./format-chats.ts";

const messageOf = (chatCount: number, draftCount: number) => {
  const message = "This can’t be undone. Your original files aren’t deleted.";
  return chatCount + draftCount > 0 ? `Includes ${formatChats(chatCount, draftCount)}. ${message}` : message;
};

export const DeleteProject = ({ project }: { readonly project: Project }) => {
  const [confirming, setConfirming] = useState(false);
  const { queries, mutations } = useStarlight();
  const { data: chatIds } = useSuspenseQuery({
    ...queries.chats(),
    select: (all) => all.filter(({ projectId }) => projectId === project.id).map(({ id }) => id),
  });
  const { unsaved, notice } = useUnsavedCopies(chatIds, confirming);
  const toastKept = useToastKeptCopies();
  const draftCount = useDraftChats().filter(({ projectId }) => projectId === project.id).length;
  const remove = useMutation({
    ...mutations.deleteProject(),
    meta: { failure: "Couldn’t delete the project" },
    onSuccess: ({ deleted, kept }, { projectId }) => {
      for (const id of deleted) chatDraft(id).set("");
      toastKept(kept);
      discardProjectDrafts(projectId);
      forgetProject(projectId);
    },
  });
  const navigate = useNavigate();
  const confirm = async (discard: ReadonlyArray<string>) => {
    await navigate({ to: "/settings" });
    remove.mutate({ projectId: project.id, discard });
  };

  return (
    <Item.Group title="Danger zone">
      <Item.List>
        <Item.Root>
          <Item.Content>
            <Item.Title>Delete project</Item.Title>
            <Item.Description>
              Its chats and drafts are deleted too, but your original files aren’t
            </Item.Description>
          </Item.Content>
          <Button intent="secondary" onClick={() => setConfirming(true)}>
            <Icon icon={Delete02Icon} />
            Delete…
          </Button>
        </Item.Root>
      </Item.List>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        action="Delete project"
        subject={project.name}
        message={`${messageOf(chatIds.length, draftCount)}${notice}`}
        icon={Delete02Icon}
        onConfirm={() => confirm([])}
        alternative={
          unsaved.length > 0
            ? { action: "Delete unsaved work too", onConfirm: () => confirm(unsaved) }
            : undefined
        }
      />
    </Item.Group>
  );
};
