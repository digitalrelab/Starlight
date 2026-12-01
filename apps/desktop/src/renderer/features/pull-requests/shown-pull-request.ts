import { type ChatPullRequest, NOTICES_BY_URGENCY } from "@starlight/client";

export const SHOWN_NOTICES_BY_URGENCY = [...NOTICES_BY_URGENCY, "merging"] as const;

export interface ShownPullRequest extends Omit<ChatPullRequest, "notice"> {
  readonly notice: (typeof SHOWN_NOTICES_BY_URGENCY)[number] | null;
  readonly hold?: "replying" | "uncommitted" | null;
}
