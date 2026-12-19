import type { ChatSummary } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useMostUrgentPullRequest } from "#renderer/features/agent/use-chat-pull-requests.ts";
import { LookIcon } from "#renderer/features/agent/look-icon.tsx";
import type { StatusNotice } from "#renderer/features/agent/status-looks.ts";
import { NOTICE_LOOKS, STATE_LOOKS } from "#renderer/features/pull-requests/pull-request-looks.ts";

interface Props {
  readonly chat: ChatSummary;
  readonly age: string;
  readonly status: StatusNotice | undefined;
}

export const ChatDetail = ({ chat, age, status }: Props) => {
  const pullRequest = useMostUrgentPullRequest(chat);
  const look = pullRequest && STATE_LOOKS[pullRequest.state];
  const notice = !status && pullRequest?.notice && NOTICE_LOOKS[pullRequest.notice];
  return (
    <>
      {look ? <LookIcon look={look} size={12} role="img" aria-label={look.iconLabel} /> : null}
      <span className="min-w-0 flex-1 truncate text-left tabular-nums">
        {pullRequest ? `#${pullRequest.number} · ` : null}
        {age}
        {notice ? (
          <>
            {" · "}
            <span className={notice.color}>{notice.text}</span>
          </>
        ) : null}
      </span>
      {status ? (
        <span className={cn("flex shrink-0 items-center gap-1 pl-1 font-medium", status.color)}>
          <LookIcon look={status} size={12} />
          {status.label}
        </span>
      ) : null}
    </>
  );
};
