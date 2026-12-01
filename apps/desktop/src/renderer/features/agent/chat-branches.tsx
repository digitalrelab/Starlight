import type { Chat, RepositoryHead } from "@starlight/client";
import { BranchRow } from "./branch-row.tsx";
import { PullRequestRow } from "./pull-request-row.tsx";
import { useChatPullRequests } from "./use-chat-pull-requests.ts";

interface Props {
  readonly chat: Chat;
  readonly head: RepositoryHead;
}

export const ChatBranches = ({ chat, head }: Props) => {
  const { current, others } = useChatPullRequests(chat);
  return (
    <>
      {current ? (
        <PullRequestRow key={current.number} chat={chat} pullRequest={current} />
      ) : (
        <BranchRow head={head} />
      )}
      {others.map((pullRequest) => (
        <PullRequestRow
          key={pullRequest.number}
          chat={chat}
          pullRequest={pullRequest}
          className="text-subtle"
        />
      ))}
    </>
  );
};
