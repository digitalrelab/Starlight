import type { Chat, RepositoryHead } from "@starlight/client";
import { cn, Icon, rowStyle } from "@starlight/ui";
import { problemWith, STATE_LOOKS } from "#renderer/features/pull-requests/pull-request-looks.ts";
import { headLabel } from "#renderer/features/repositories/head-label.ts";
import { headLook } from "#renderer/features/repositories/head-look.ts";
import { useChatPullRequest } from "./use-chat-pull-request.ts";

interface Props {
  readonly chat: Chat;
  readonly head: RepositoryHead;
}

export const ChatBranch = ({ chat, head }: Props) => {
  const pullRequest = useChatPullRequest(chat);
  const { icon, label } = headLook(head);
  const name = <span className="min-w-0 flex-1 truncate">{label}</span>;
  const title = headLabel({ head }) ?? undefined;

  if (!pullRequest) {
    return (
      <div title={title} className={rowStyle()}>
        <Icon icon={icon} className="text-subtle" />
        {name}
      </div>
    );
  }

  const { number, state, url } = pullRequest;
  const look = STATE_LOOKS[state];
  const problem = problemWith(pullRequest);
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      title={[title, problem].filter(Boolean).join("\n")}
      className={cn(rowStyle(), "focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered")}
    >
      <Icon icon={look.icon} className={look.color} role="img" aria-label={look.iconLabel} />
      {name}
      {problem ? (
        <span role="img" aria-label={problem} className="size-1.5 shrink-0 rounded-full bg-danger-bold" />
      ) : null}
      <span className="shrink-0 text-sm text-subtle tabular-nums">#{number}</span>
    </a>
  );
};
