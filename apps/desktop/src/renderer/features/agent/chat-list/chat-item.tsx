import type { ChatSummary } from "@starlight/client";
import type { IconProps } from "@starlight/icons";
import { useStore } from "@starlight/store";
import { NavItem, useListTooltipCard, windowFocus } from "@starlight/ui";
import { Link, useParams } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useHasDraft } from "#renderer/features/agent/chat-drafts.ts";
import { ChatMenuItems } from "#renderer/features/agent/chat-menu-items.tsx";
import { ChatNameField } from "#renderer/features/agent/chat-name-field.tsx";
import { activeStatus, needsAttention } from "#renderer/features/agent/chat-status.ts";
import { STATUS_NOTICES } from "#renderer/features/agent/status-looks.ts";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { OpenMenuItems } from "#renderer/features/navigation/open-menu-items.tsx";
import { useModelName } from "#renderer/features/providers/use-model-name.ts";
import { headName } from "#renderer/features/repositories/head.ts";
import { ChatCard } from "./chat-card.tsx";
import { ChatDetail } from "./chat-detail.tsx";
import { ChatGlyph } from "./chat-glyph.tsx";
import type { RowSelection } from "./row-selection.tsx";

interface Props {
  readonly chat: ChatSummary;
  readonly age?: string;
  readonly idleIcon?: IconProps["icon"];
  readonly detailed?: boolean;
  readonly rowSelection?: RowSelection;
}

export const ChatItem = ({ chat, age, idleIcon, detailed = false, rowSelection }: Props) => {
  const { id, title, head } = chat;
  const [renaming, setRenaming] = useState(false);
  const row = useRef<HTMLAnchorElement>(null);
  const open = useParams({ strict: false, select: ({ chatId }) => chatId === id });
  const drafted = useHasDraft(id) && !open;
  const viewed = useStore(windowFocus, (focused) => focused && open);
  const shown = { ...chat, unread: chat.unread && !viewed };
  const status = activeStatus(shown);
  const emphasized = needsAttention(shown);
  const modelName = useModelName(chat);
  const details = [head && headName(head), modelName].filter(Boolean);
  const card = useListTooltipCard(<ChatCard chat={chat} status={status} />);

  const replying = status === "replying";
  const notice = status && STATUS_NOTICES[status];
  const layout = {
    icon: <ChatGlyph status={status} drafted={drafted} idleIcon={idleIcon} />,
    detail: detailed ? <ChatDetail chat={chat} notice={notice} /> : undefined,
  };

  if (renaming) {
    return (
      <NavItem render={<div />} {...layout} className="bg-neutral">
        <ChatNameField
          chat={chat}
          onEnd={() => setRenaming(false)}
          finalFocus={row}
          className="block max-w-full field-sizing-content"
        />
      </NavItem>
    );
  }

  const link = chatLink(chat);
  const items = (
    <OpenMenuItems open={link}>
      <ChatMenuItems chat={chat} onRename={() => setRenaming(true)} />
    </OpenMenuItems>
  );

  return (
    <NavItem
      render={<Link ref={row} {...link} />}
      menu={{ label: "Chat actions", items: rowSelection?.menuFor(items) ?? items }}
      selected={rowSelection?.selected}
      onClick={rowSelection?.onClick}
      {...layout}
      tone={emphasized ? notice?.tone : undefined}
      trailing={replying ? null : age}
      aria-description={details.join(", ")}
      {...card}
    >
      {emphasized ? (
        <strong className="font-semibold">{title}</strong>
      ) : (
        <span className={replying ? "text-subtle group-aria-[current=page]:text-inherit" : undefined}>
          {title}
        </span>
      )}
    </NavItem>
  );
};
