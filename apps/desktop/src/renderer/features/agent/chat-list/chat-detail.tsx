import type { ChatSummary } from "@starlight/client";
import { useMostUrgentPullRequest } from "#renderer/features/agent/use-chat-pull-requests.ts";
import { LookIcon } from "#renderer/features/agent/look-icon.tsx";
import { NOTICE_LOOKS, STATE_LOOKS } from "#renderer/features/pull-requests/pull-request-looks.ts";

interface Props {
  readonly chat: ChatSummary;
  readonly age: string;
}

export const ChatDetail = ({ chat, age }: Props) => {
  const pullRequest = useMostUrgentPullRequest(chat);
  const look = pullRequest && STATE_LOOKS[pullRequest.state];
  const notice = pullRequest?.notice && NOTICE_LOOKS[pullRequest.notice];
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
    </>
  );
};
