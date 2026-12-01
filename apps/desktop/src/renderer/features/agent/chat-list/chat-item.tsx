import type { ChatSummary } from "@starlight/client";
import { useStore } from "@starlight/store";
import { type IconProps, NavItem, windowFocus } from "@starlight/ui";
import { Link, useParams } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useHasDraft } from "#renderer/features/agent/chat-drafts.ts";
import { ChatMenuItems } from "#renderer/features/agent/chat-menu-items.tsx";
import { ChatNameField } from "#renderer/features/agent/chat-name-field.tsx";
import { activeStatus, canMarkDone, needsAttention } from "#renderer/features/agent/chat-status.ts";
import { MarkDoneAction, useMarkChatsDone } from "#renderer/features/agent/mark-done.tsx";
import { STATUS_NOTICES } from "#renderer/features/agent/status-looks.ts";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useModelName } from "#renderer/features/providers/use-model-name.ts";
import { headName } from "#renderer/features/repositories/head.ts";
import { ChatDetail } from "./chat-detail.tsx";
import { ChatGlyph } from "./chat-glyph.tsx";
import type { RowSelection } from "./row-selection.tsx";

interface Props {
  readonly chat: ChatSummary;
  readonly age?: string;
  readonly dimsWhenDone?: boolean;
  readonly idleIcon?: IconProps["icon"];
  readonly repositoryName?: string | undefined;
  readonly rowSelection?: RowSelection;
}

export const ChatItem = ({
  chat,
  age,
  dimsWhenDone = false,
  idleIcon,
  repositoryName,
  rowSelection,
}: Props) => {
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
  const markDone = useMarkChatsDone();

  const replying = status === "replying";
  const dimmed = replying || (dimsWhenDone && chat.status === "done");
  const notice = status && STATUS_NOTICES[status];
  const layout = {
    icon: <ChatGlyph status={status} drafted={drafted} idleIcon={idleIcon} />,
    detail:
      repositoryName === undefined ? undefined : (
        <ChatDetail chat={chat} repositoryName={repositoryName} notice={notice} />
      ),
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

  const items = <ChatMenuItems chat={chat} onRename={() => setRenaming(true)} />;

  return (
    <NavItem
      render={<Link ref={row} {...chatLink(chat)} />}
      menu={{ label: "Chat actions", items: rowSelection?.menuFor(items) ?? items }}
      action={
        canMarkDone(chat.status) ? (
          <MarkDoneAction
            onClick={() => {
              markDone([id]);
              row.current?.focus({ preventScroll: true });
            }}
          />
        ) : undefined
      }
      selected={rowSelection?.selected}
      onClick={rowSelection?.onClick}
      {...layout}
      tone={emphasized ? notice?.tone : undefined}
      trailing={replying ? null : age}
      title={[title, head && headName(head), modelName].filter(Boolean).join("\n")}
    >
      {emphasized ? (
        <strong className="font-semibold">{title}</strong>
      ) : (
        <span className={dimmed ? "text-subtle group-aria-[current=page]:text-inherit" : undefined}>
          {title}
        </span>
      )}
    </NavItem>
  );
};
