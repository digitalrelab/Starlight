import { Schema } from "effect";

export const PullRequestState = Schema.Literals(["draft", "open", "merged", "closed"]);
export type PullRequestState = typeof PullRequestState.Type;

export const PullRequestNotice = Schema.Literals(["conflict", "checksFailed", "changesRequested", "ready"]);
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

export class PullRequestsUnavailable extends Schema.TaggedError<PullRequestsUnavailable>()(
  "PullRequestsUnavailable",
  {},
) {
  override get message() {
    return "Starlight couldn’t get this project’s pull requests.";
  }
}
