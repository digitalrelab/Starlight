import { Schema } from "effect";
import { ChatId } from "./chat.ts";

export const PullRequestState = Schema.Literals(["draft", "open", "merged", "closed"]);

export const NOTICES_BY_URGENCY = ["conflict", "checksFailed", "changesRequested", "ready"] as const;

export const PullRequestNotice = Schema.Literals(NOTICES_BY_URGENCY);
export type PullRequestNotice = typeof PullRequestNotice.Type;

export const PullRequest = Schema.Struct({
  branch: Schema.String,
  number: Schema.Number,
  url: Schema.String,
  state: PullRequestState,
  notice: Schema.NullOr(PullRequestNotice),
  checking: Schema.Boolean,
});
export type PullRequest = typeof PullRequest.Type;

export const isOpenPullRequest = ({ state }: Pick<PullRequest, "state">) =>
  state === "open" || state === "draft";

export const ChatPullRequest = Schema.Struct({ ...PullRequest.fields, chatId: ChatId });
export type ChatPullRequest = typeof ChatPullRequest.Type;

export class PullRequestsUnavailable extends Schema.TaggedError<PullRequestsUnavailable>()(
  "PullRequestsUnavailable",
  {},
) {
  override get message() {
    return "Starlight couldn’t get this project’s pull requests.";
  }
}
