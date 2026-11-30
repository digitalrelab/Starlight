import type { ChatSummary, PullRequest } from "@starlight/client";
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
import { pullRequestDetail } from "#renderer/features/pull-requests/pull-request-detail.tsx";
import { headLabel } from "#renderer/features/repositories/head-label.ts";
import { windowFocus } from "#renderer/lib/window.ts";
import { ChatGlyph } from "./chat-glyph.tsx";
import { chatPlace } from "./chat-place.ts";
import { ROW_ICON_SIZE, RowDetail } from "./row-detail.tsx";
import type { RowSelection } from "./row-selection.tsx";

interface Props {
  readonly chat: ChatSummary;
  readonly age?: string;
  readonly idleIcon?: IconProps["icon"];
  readonly repositoryName?: string | undefined;
  readonly pullRequest?: PullRequest | undefined;
  readonly rowSelection?: RowSelection;
}

export const ChatItem = ({ chat, age, idleIcon, repositoryName, pullRequest, rowSelection }: Props) => {
  const { id, title } = chat;
  const [renaming, setRenaming] = useState(false);
  const row = useRef<HTMLAnchorElement>(null);
  const open = useParams({ strict: false, select: ({ chatId }) => chatId === id });
  const drafted = useHasDraft(id) && !open;
  const viewed = useStore(windowFocus, (focused) => focused && open);
  const status = shownStatus(chat, viewed);
  const modelName = useModelName(chat);

  const glyph = <ChatGlyph status={status} drafted={drafted} idleIcon={idleIcon} />;
  const provider = (
    <Icon icon={providerAppearance(chat.provider).icon} size={ROW_ICON_SIZE} className="text-subtlest" />
  );
  const detail =
    repositoryName === undefined ? undefined : (
      <RowDetail {...(pullRequest ? pullRequestDetail(pullRequest) : chatPlace(chat, repositoryName))}>
        {glyph}
        {provider}
      </RowDetail>
    );
  const layout = detail ? { detail } : idleIcon ? { icon: glyph } : { mark: glyph };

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

  const items = <ChatMenuItems chat={chat} pullRequest={pullRequest} onRename={() => setRenaming(true)} />;

  return (
    <NavItem
      render={<Link ref={row} {...chatLink(chat)} />}
      menu={{ label: "Chat actions", items: rowSelection?.menuFor(items) ?? items }}
      selected={rowSelection?.selected}
      onClick={rowSelection?.onClick}
      {...layout}
      trailing={
        age ? (
          <span className="flex items-center gap-1">
            {detail ? null : provider}
            <span className="min-w-6">{age}</span>
          </span>
        ) : null
      }
      title={[title, headLabel(chat), modelName].filter(Boolean).join("\n")}
    >
      {isUnseen(status) ? <strong className="font-semibold">{title}</strong> : title}
    </NavItem>
  );
};
