import type { Approval } from "@starlight/client";
import type { SubagentId } from "#renderer/features/agent/subagents/subagents.ts";

type Action = Approval["action"];

export interface RequestProps {
  readonly requesterId?: SubagentId | undefined;
  readonly others: number;
}

export interface CardProps<Tag extends Action["_tag"]> {
  readonly chatId: string;
  readonly id: string;
  readonly action: Extract<Action, { readonly _tag: Tag }>;
  readonly request: RequestProps;
}
