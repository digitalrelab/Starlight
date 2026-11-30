import { Schema } from "effect";

export const GitHubChecks = Schema.TaggedStruct("GitHubChecks", {
  repository: Schema.String.annotate({ description: "The GitHub repository, like owner/name." }).check(
    Schema.isPattern(/^[\w.-]+\/[\w.-]+$/),
  ),
  commit: Schema.String.annotate({
    description: "The full ID of a commit that's already on GitHub.",
  }).check(Schema.isPattern(/^[0-9a-f]{40}$/)),
});
export type GitHubChecks = typeof GitHubChecks.Type;

export const LiveCardTarget = Schema.Union([GitHubChecks]);
export type LiveCardTarget = typeof LiveCardTarget.Type;
