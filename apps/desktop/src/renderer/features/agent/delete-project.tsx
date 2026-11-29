import { Delete02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Button, ConfirmDialog, Icon, Item } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { forgetProject } from "#renderer/features/projects/project-memory.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, discardProjectDrafts, useDraftChats } from "./chat-drafts.ts";
import { formatChats } from "./format-chats.ts";

const messageOf = (chatCount: number, draftCount: number) =>
  [
    ...(chatCount + draftCount > 0
      ? [`This also deletes ${formatChats(chatCount, draftCount)} for good.`]
      : []),
    ...(chatCount > 0 ? ["Any reply in progress stops."] : []),
    "Your files aren’t deleted.",
  ].join(" ");

export const DeleteProject = ({ project }: { readonly project: Project }) => {
  const [confirming, setConfirming] = useState(false);
  const { queries, mutations } = useStarlight();
  const { data: chatCount } = useSuspenseQuery({
    ...queries.chats(),
    select: (all) => all.filter(({ projectId }) => projectId === project.id).length,
  });
  const draftCount = useDraftChats().filter(({ projectId }) => projectId === project.id).length;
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

  const onConfirm = async () => {
    await navigate({ to: "/settings" });
    remove.mutate(project.id);
  };

  return (
    <Item.Group title="Danger zone">
      <Item.List>
        <Item.Root>
          <Item.Content>
            <Item.Title>Delete project</Item.Title>
            <Item.Description>Its chats and drafts are deleted too, but your files aren’t</Item.Description>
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
        message={messageOf(chatCount, draftCount)}
        icon={Delete02Icon}
        onConfirm={() => void onConfirm()}
      />
    </Item.Group>
  );
};
