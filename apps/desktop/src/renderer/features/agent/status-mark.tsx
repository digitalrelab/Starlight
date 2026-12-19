import { cn, CornerDot } from "@starlight/ui";
import type { ActiveStatus, AttentionStatus } from "./chat-status.ts";
import { LookIcon } from "./look-icon.tsx";
import { CHAT_STATUS_LOOKS } from "./status-looks.ts";

const UNREAD = "bg-selected-bold";

export const StatusMark = ({ status }: { readonly status: ActiveStatus }) => {
  const { label } = CHAT_STATUS_LOOKS[status];
  return status === "unread" ? (
    <span role="img" aria-label={label} className="grid size-4 place-items-center">
      <span className={cn("size-2 rounded-full", UNREAD)} />
    </span>
  ) : (
    <LookIcon look={CHAT_STATUS_LOOKS[status]} role="img" aria-label={label} />
  );
};

export const AttentionDot = ({ status }: { readonly status: AttentionStatus }) => (
  <CornerDot className={status === "unread" ? UNREAD : cn("bg-current", CHAT_STATUS_LOOKS[status].color)} />
);
