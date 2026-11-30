import type { ChatSummary } from "@starlight/client";
import { useStore } from "@starlight/store";
import { Icon, type IconProps, NavItem } from "@starlight/ui";
import { Link, useParams } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useHasDraft } from "#renderer/features/agent/chat-drafts.ts";
import { ChatMenuItems } from "#renderer/features/agent/chat-menu-items.tsx";
import { ChatNameField } from "#renderer/features/agent/chat-name-field.tsx";
import { isUnseen, shownStatus } from "#renderer/features/agent/chat-status.ts";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { providerAppearance } from "#renderer/features/providers/provider-appearance.ts";
import { useModelName } from "#renderer/features/providers/use-model-name.ts";
import { windowFocus } from "#renderer/lib/window.ts";
import { ChatGlyph } from "./chat-glyph.tsx";
import type { RowSelection } from "./row-selection.tsx";

const PROVIDER_ICON_SIZE = 12;

interface Props {
  readonly chat: ChatSummary;
  readonly age?: string;
  readonly idleIcon?: IconProps["icon"];
  readonly rowSelection?: RowSelection;
}

export const ChatItem = ({ chat, age, idleIcon, rowSelection }: Props) => {
  const { id, title } = chat;
  const [renaming, setRenaming] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  const open = useParams({ strict: false, select: ({ chatId }) => chatId === id });
  const drafted = useHasDraft(id) && !open;
  const viewed = useStore(windowFocus, (focused) => focused && open);
  const status = shownStatus(chat, viewed);
  const modelName = useModelName(chat);

  const icon = <ChatGlyph status={status} drafted={drafted} idleIcon={idleIcon} />;

  if (renaming) {
    return (
      <NavItem render={<div />} icon={icon} className="bg-neutral">
        <ChatNameField
          chat={chat}
          onEnd={() => setRenaming(false)}
          finalFocus={link}
          className="block max-w-full field-sizing-content"
        />
      </NavItem>
    );
  }

  const items = <ChatMenuItems chat={chat} onRename={() => setRenaming(true)} />;

  return (
    <NavItem
      render={<Link ref={link} {...chatLink(chat)} />}
      menu={{ label: "Chat actions", items: rowSelection?.menuFor(items) ?? items }}
      selected={rowSelection?.selected}
      onClick={rowSelection?.onClick}
      icon={icon}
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
