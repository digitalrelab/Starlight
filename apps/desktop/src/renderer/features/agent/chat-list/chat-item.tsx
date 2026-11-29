import { Delete02Icon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { chatReference, type ChatSummary } from "@starlight/client";
import { useStore } from "@starlight/store";
import { Icon, type IconProps, Menu, NavItem, RenameInput } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { useHasDraft } from "#renderer/features/agent/chat-drafts.ts";
import { isUnseen, shownStatus } from "#renderer/features/agent/chat-status.ts";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { providerAppearance } from "#renderer/features/providers/provider-appearance.ts";
import { useModelName } from "#renderer/features/providers/use-model-name.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { windowFocus } from "#renderer/lib/window-focus.ts";
import { ChatGlyph } from "./chat-glyph.tsx";
import { useConfirmDeleteChats } from "./delete-chats.tsx";
import type { RowSelection } from "./row-selection.tsx";

const PROVIDER_ICON_SIZE = 12;

interface Props {
  readonly chat: ChatSummary;
  readonly age?: string;
  readonly idleIcon?: IconProps["icon"];
  readonly rowSelection?: RowSelection;
}

export const ChatItem = ({ chat, age, idleIcon, rowSelection }: Props) => {
  const { id, projectId, title } = chat;
  const [renaming, setRenaming] = useState(false);
  const confirmDelete = useConfirmDeleteChats();
  const { mutations } = useStarlight();
  const rename = useMutation({ ...mutations.renameChat(), meta: { failure: "Couldn’t rename the chat" } });
  const open = useParams({ strict: false, select: ({ chatId }) => chatId === id });
  const drafted = useHasDraft(id) && !open;
  const viewed = useStore(windowFocus, (focused) => focused && open);
  const status = shownStatus(chat, viewed);
  const modelName = useModelName(chat);

  if (renaming) {
    return (
      <RenameInput
        autoFocus
        value={title}
        aria-label="Chat title"
        onRename={(next) => rename.mutate({ chatId: id, title: next })}
        onClose={() => setRenaming(false)}
      />
    );
  }

  const items = (
    <>
      <Menu.Item icon={PencilEdit02Icon} onClick={() => setRenaming(true)}>
        Rename
      </Menu.Item>
      <FavoriteMenuItem projectId={projectId} target={chatReference(id)} />
      <Menu.Separator />
      <Menu.Item icon={Delete02Icon} onClick={() => confirmDelete({ title, chats: [id], drafts: [] })}>
        Delete
      </Menu.Item>
    </>
  );

  return (
    <NavItem
      render={<Link {...chatLink(chat)} />}
      menu={{ label: "Chat actions", items: rowSelection?.menuFor(items) ?? items }}
      selected={rowSelection?.selected}
      onClick={rowSelection?.onClick}
      icon={<ChatGlyph status={status} drafted={drafted} idleIcon={idleIcon} />}
      trailing={
        age ? (
          <span className="flex items-center gap-1">
            <Icon icon={providerAppearance(chat.provider).icon} size={PROVIDER_ICON_SIZE} />
            <span className="min-w-6">{age}</span>
          </span>
        ) : null
      }
      title={modelName ? `${title}\n${modelName}` : title}
    >
      {isUnseen(status) ? <strong className="font-semibold">{title}</strong> : title}
    </NavItem>
  );
};
