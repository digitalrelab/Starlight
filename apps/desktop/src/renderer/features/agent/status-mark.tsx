import { cn, CornerDot } from "@starlight/ui";
import type { ActiveStatus, AttentionStatus } from "./chat-status.ts";
import { LookIcon } from "./look-icon.tsx";
import { ASKING, FAILED, INTERRUPTED, STATUS_LABELS, WAITING, WORKING } from "./status-looks.ts";

const UNREAD = "bg-selected-bold";

const LOOKS = {
  waiting: WAITING,
  asking: ASKING,
  replying: WORKING,
  failed: FAILED,
  interrupted: INTERRUPTED,
};

export const StatusMark = ({ status }: { readonly status: ActiveStatus }) => {
  const label = STATUS_LABELS[status];
  return status === "unread" ? (
    <span role="img" aria-label={label} className="grid size-4 place-items-center">
      <span className={cn("size-2 rounded-full", UNREAD)} />
    </span>
  ) : (
    <LookIcon look={LOOKS[status]} role="img" aria-label={label} />
  );
};

const ATTENTION_COLORS: Record<AttentionStatus, string> = {
  waiting: cn("bg-current", WAITING.color),
  asking: cn("bg-current", ASKING.color),
  failed: cn("bg-current", FAILED.color),
  interrupted: cn("bg-current", INTERRUPTED.color),
  unread: UNREAD,
};

export const AttentionDot = ({ status }: { readonly status: AttentionStatus }) => (
  <CornerDot className={ATTENTION_COLORS[status]} />
);
