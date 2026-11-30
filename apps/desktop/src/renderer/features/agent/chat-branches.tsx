import type { Chat, RepositoryHead } from "@starlight/client";
import { BranchRow } from "./branch-row.tsx";
import { useChatPullRequests } from "./use-chat-pull-requests.ts";

interface Props {
  readonly chat: Chat;
  readonly head: RepositoryHead;
}

export const ChatBranches = ({ chat, head }: Props) => {
  const { current, others } = useChatPullRequests(chat);
  return (
    <>
      <BranchRow head={head} pullRequest={current} />
      {others.map((pullRequest) => (
        <BranchRow
          key={pullRequest.branch}
          head={{ _tag: "Branch", name: pullRequest.branch }}
          pullRequest={pullRequest}
          className="text-subtle"
        />
      ))}
    </>
  );
};
