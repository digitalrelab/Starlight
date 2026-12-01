import type { Chat, RepositoryHead } from "@starlight/client";
import { BranchRow } from "./branch-row.tsx";
import { PullRequestRow } from "./pull-request-row.tsx";
import { useChatPullRequests } from "./use-chat-pull-requests.ts";

interface Props {
  readonly chat: Chat;
  readonly head: RepositoryHead;
  readonly mergeAllowed: boolean;
}

export const ChatBranches = ({ chat, head, mergeAllowed }: Props) => {
  const { current, others } = useChatPullRequests(chat);
  const shared = { chat, mergeAllowed };
  return (
    <>
      {current ? (
        <PullRequestRow key={current.number} {...shared} pullRequest={current} />
      ) : (
        <BranchRow head={head} />
      )}
      {others.map((pullRequest) => (
        <PullRequestRow
          key={pullRequest.number}
          {...shared}
          pullRequest={pullRequest}
          className="text-subtle"
        />
      ))}
    </>
  );
};
