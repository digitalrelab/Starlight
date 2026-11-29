import type { Approval } from "@starlight/client";

type Action = Approval["action"];

export interface CardProps<Tag extends Action["_tag"]> {
  readonly chatId: string;
  readonly id: string;
  readonly action: Extract<Action, { readonly _tag: Tag }>;
  readonly others: number;
}
