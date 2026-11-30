import type { ChatSummary, PullRequest } from "@starlight/client";
import { useStore } from "@starlight/store";
import { type IconProps, NavItem, windowFocus } from "@starlight/ui";
import { Link, useParams } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useHasDraft } from "#renderer/features/agent/chat-drafts.ts";
import { ChatMenuItems } from "#renderer/features/agent/chat-menu-items.tsx";
import { ChatNameField } from "#renderer/features/agent/chat-name-field.tsx";
import { needsAttention, shownStatus } from "#renderer/features/agent/chat-status.ts";
import { FAILED, INTERRUPTED, STATUS_LABELS, WAITING } from "#renderer/features/agent/status-looks.ts";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useModelName } from "#renderer/features/providers/use-model-name.ts";
import { pullRequestDetail } from "#renderer/features/pull-requests/pull-request-detail.tsx";
import { headName } from "#renderer/features/repositories/head.ts";
import { ChatGlyph } from "./chat-glyph.tsx";
import { chatPlace } from "./chat-place.ts";
import { RowDetail } from "./row-detail.tsx";
import type { RowSelection } from "./row-selection.tsx";

const NOTICES = {
  waiting: { tone: "warning", color: WAITING.color, label: STATUS_LABELS.waiting },
  failed: { tone: "danger", color: FAILED.color, label: STATUS_LABELS.failed },
  interrupted: { tone: "warning", color: INTERRUPTED.color, label: STATUS_LABELS.interrupted },
} as const;

interface Props {
  readonly chat: ChatSummary;
  readonly age?: string;
  readonly idleIcon?: IconProps["icon"];
  readonly repositoryName?: string | undefined;
  readonly pullRequest?: PullRequest | undefined;
  readonly rowSelection?: RowSelection;
}

export const ChatItem = ({ chat, age, idleIcon, repositoryName, pullRequest, rowSelection }: Props) => {
  const { id, title, head } = chat;
  const [renaming, setRenaming] = useState(false);
  const row = useRef<HTMLAnchorElement>(null);
  const open = useParams({ strict: false, select: ({ chatId }) => chatId === id });
  const drafted = useHasDraft(id) && !open;
  const viewed = useStore(windowFocus, (focused) => focused && open);
  const status = shownStatus(chat, viewed);
  const modelName = useModelName(chat);

  const replying = status === "replying";
  const notice =
    status === "waiting" || status === "failed" || status === "interrupted" ? NOTICES[status] : undefined;
  const layout = {
    icon: <ChatGlyph status={status} drafted={drafted} idleIcon={idleIcon} />,
    detail:
      repositoryName === undefined ? undefined : (
        <RowDetail
          {...(pullRequest ? pullRequestDetail(pullRequest) : chatPlace(chat, repositoryName))}
          notice={notice}
        />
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
      selected={rowSelection?.selected}
      onClick={rowSelection?.onClick}
      {...layout}
      tone={notice?.tone}
      trailing={replying ? null : age}
      title={[title, head && headName(head), modelName].filter(Boolean).join("\n")}
    >
      {needsAttention(status) ? (
        <strong className="font-semibold">{title}</strong>
      ) : (
        <span className={replying ? "text-subtle group-aria-[current=page]:text-inherit" : undefined}>
          {title}
        </span>
      )}
    </NavItem>
  );
};
