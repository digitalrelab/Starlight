import type { ChatSummary } from "@starlight/client";
import type { ComponentProps } from "react";
import { useMostUrgentPullRequest } from "#renderer/features/agent/use-chat-pull-requests.ts";
import { pullRequestDetail } from "#renderer/features/pull-requests/pull-request-detail.tsx";
import { chatPlace } from "./chat-place.ts";
import { RowDetail } from "./row-detail.tsx";

interface Props extends Pick<ComponentProps<typeof RowDetail>, "notice"> {
  readonly chat: ChatSummary;
}

export const ChatDetail = ({ chat, notice }: Props) => {
  const pullRequest = useMostUrgentPullRequest(chat);
  return <RowDetail {...(pullRequest ? pullRequestDetail(pullRequest) : chatPlace(chat))} notice={notice} />;
};
