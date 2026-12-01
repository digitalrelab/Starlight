import type { ChatSummary } from "@starlight/client";
import type { ComponentProps } from "react";
import { useChatPullRequests } from "#renderer/features/agent/use-chat-pull-requests.ts";
import { mostUrgentOf } from "#renderer/features/pull-requests/chat-pull-requests.ts";
import { pullRequestDetail } from "#renderer/features/pull-requests/pull-request-detail.tsx";
import { chatPlace } from "./chat-place.ts";
import { RowDetail } from "./row-detail.tsx";

interface Props extends Pick<ComponentProps<typeof RowDetail>, "notice"> {
  readonly chat: ChatSummary;
  readonly repositoryName: string;
}

export const ChatDetail = ({ chat, repositoryName, notice }: Props) => {
  const pullRequest = mostUrgentOf(useChatPullRequests(chat));
  return (
    <RowDetail
      {...(pullRequest ? pullRequestDetail(pullRequest) : chatPlace(chat, repositoryName))}
      notice={notice}
    />
  );
};
