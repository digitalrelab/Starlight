import { Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { ConfirmDialog, Menu, NavItem } from "@starlight/ui";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { type DraftChat, discardDraftChat, useDraftTitle } from "./chat-drafts.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";

export const DraftChatItem = ({ draft }: { readonly draft: DraftChat }) => {
  const { id, projectId } = draft;
  const [discarding, setDiscarding] = useState(false);
  const navigate = useNavigate();
  const current = useSearch({ strict: false, select: (search) => search.draft === id });
  const title = useDraftTitle(id) || "New Chat";

  return (
    <>
      <NavItem
        icon={PencilEdit01Icon}
        tone="warning"
        render={<Link {...newChatLink(projectId, id)} />}
        menu={{
          label: "Draft actions",
          items: (
            <Menu.Item icon={Delete02Icon} onClick={() => setDiscarding(true)}>
              Discard
            </Menu.Item>
          ),
        }}
      >
        {title}
      </NavItem>
      <ConfirmDialog
        open={discarding}
        onOpenChange={setDiscarding}
        action="Discard draft"
        subject={title}
        message="The unsent message is discarded for good."
        icon={Delete02Icon}
        onConfirm={async () => {
          if (current) await navigate(newChatLink(projectId));
          discardDraftChat(id);
        }}
      />
    </>
  );
};
