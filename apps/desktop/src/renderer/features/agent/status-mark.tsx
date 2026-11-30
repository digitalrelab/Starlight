import { cn, CornerDot, Icon } from "@starlight/ui";
import type { ActiveStatus, AttentionStatus } from "./chat-status.ts";
import { FAILED, INTERRUPTED, STATUS_LABELS, WAITING } from "./status-looks.ts";

const UNREAD = "bg-selected-bold";

const SPINNER =
  "size-3 animate-spin border-[1.5px] border-current/25 border-t-current text-subtle motion-reduce:animate-none";

interface CircleProps {
  readonly label: string;
  readonly className: string;
}

const Circle = ({ label, className }: CircleProps) => (
  <span role="img" aria-label={label} className="grid size-4 place-items-center">
    <span className={cn("rounded-full", className)} />
  </span>
);

export const StatusMark = ({ status }: { readonly status: ActiveStatus }) => {
  const label = STATUS_LABELS[status];
  switch (status) {
    case "waiting":
      return <Icon icon={WAITING.icon} role="img" aria-label={label} className={WAITING.color} />;
    case "replying":
      return <Circle label={label} className={SPINNER} />;
    case "failed":
      return <Icon icon={FAILED.icon} role="img" aria-label={label} className={FAILED.color} />;
    case "interrupted":
      return <Icon icon={INTERRUPTED.icon} role="img" aria-label={label} className={INTERRUPTED.color} />;
    case "unread":
      return <Circle label={label} className={cn("size-2", UNREAD)} />;
  }
};

const ATTENTION_COLORS: Record<AttentionStatus, string> = {
  waiting: cn("bg-current", WAITING.color),
  failed: cn("bg-current", FAILED.color),
  interrupted: cn("bg-current", INTERRUPTED.color),
  unread: UNREAD,
};

export const AttentionDot = ({ status }: { readonly status: AttentionStatus }) => (
  <CornerDot className={ATTENTION_COLORS[status]} />
);
