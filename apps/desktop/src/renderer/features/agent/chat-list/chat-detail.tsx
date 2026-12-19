import type { ChatSummary } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useMostUrgentPullRequest } from "#renderer/features/agent/use-chat-pull-requests.ts";
import { LookIcon } from "#renderer/features/agent/look-icon.tsx";
import type { StatusNotice } from "#renderer/features/agent/status-looks.ts";
import { NOTICE_LOOKS, STATE_LOOKS } from "#renderer/features/pull-requests/pull-request-looks.ts";

interface Props {
  readonly chat: ChatSummary;
  readonly age: string;
  readonly notice: StatusNotice | undefined;
}

export const ChatDetail = ({ chat, age, notice }: Props) => {
  const pullRequest = useMostUrgentPullRequest(chat);
  const look = pullRequest && STATE_LOOKS[pullRequest.state];
  const pullRequestNotice = !notice && pullRequest?.notice && NOTICE_LOOKS[pullRequest.notice];
  return (
    <>
      {look ? <LookIcon look={look} size={12} role="img" aria-label={look.iconLabel} /> : null}
      <span className="min-w-0 flex-1 truncate text-left tabular-nums">
        {pullRequest ? `#${pullRequest.number} · ` : null}
        {age}
        {pullRequestNotice ? (
          <>
            {" · "}
            <span className={pullRequestNotice.color}>{pullRequestNotice.text}</span>
          </>
        ) : null}
      </span>
      {notice ? (
        <span className={cn("flex shrink-0 items-center gap-1 pl-1 font-medium", notice.color)}>
          <LookIcon look={notice} size={12} />
          {notice.label}
        </span>
      ) : null}
    </>
  );
};
