import { Schema, Struct } from "effect";
import { ChatId } from "./chat.ts";
import { ObjectId } from "./comparison.ts";
import { LineTotals } from "./diff.ts";
import { EntryRef } from "./ids.ts";

export const PullRequestState = Schema.Literals(["draft", "open", "merged", "closed"]);

export const NOTICES_BY_URGENCY = ["conflict", "checksFailed", "changesRequested", "ready"] as const;

export const PullRequestNotice = Schema.Literals(NOTICES_BY_URGENCY);
export type PullRequestNotice = typeof PullRequestNotice.Type;

export const MergeMethod = Schema.Literals(["squash", "merge", "rebase"]);
export type MergeMethod = typeof MergeMethod.Type;

export const MergeRoute = Schema.Union([
  Schema.TaggedStruct("Direct", { methods: Schema.NonEmptyArray(MergeMethod) }),
  Schema.TaggedStruct("Queue", {}),
]);
export type MergeRoute = typeof MergeRoute.Type;

export const PullRequest = Schema.Struct({
  branch: Schema.String,
  target: Schema.String,
  head: ObjectId,
  number: Schema.Number,
  title: Schema.String,
  url: Schema.String,
  state: PullRequestState,
  notice: Schema.NullOr(PullRequestNotice),
  checking: Schema.Boolean,
  merge: Schema.NullOr(MergeRoute),
});
export type PullRequest = typeof PullRequest.Type;

export const isOpenPullRequest = ({ state }: Pick<PullRequest, "state">) =>
  state === "open" || state === "draft";

export const ChatPullRequest = Schema.Struct({
  ...PullRequest.fields,
  chatId: ChatId,
  folder: EntryRef,
});
export type ChatPullRequest = typeof ChatPullRequest.Type;

export const PullRequestDetails = Schema.Struct({
  ...Struct.pick(PullRequest.fields, ["target", "head"]),
  lineTotals: LineTotals,
  commits: Schema.Array(Schema.String),
  partial: Schema.Boolean,
});
export type PullRequestDetails = typeof PullRequestDetails.Type;

export const MergeRequest = Schema.Struct({
  chatId: ChatId,
  ...Struct.pick(PullRequest.fields, ["number", "target", "head"]),
  method: MergeMethod,
});
export type MergeRequest = typeof MergeRequest.Type;

export class MergeFailed extends Schema.TaggedError<MergeFailed>()("MergeFailed", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason;
  }
}

export class PullRequestDetailsUnavailable extends Schema.TaggedError<PullRequestDetailsUnavailable>()(
  "PullRequestDetailsUnavailable",
  {},
) {
  override get message() {
    return "Starlight couldn’t load this pull request’s commits.";
  }
}

export class PullRequestsUnavailable extends Schema.TaggedError<PullRequestsUnavailable>()(
  "PullRequestsUnavailable",
  {},
) {
  override get message() {
    return "Starlight couldn’t get this project’s pull requests.";
  }
}
