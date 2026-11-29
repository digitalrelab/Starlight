import { cn, CornerDot, Icon } from "@starlight/ui";
import type { ActiveStatus, AttentionStatus } from "./chat-status.ts";
import { FAILED, WAITING } from "./status-looks.ts";

const UNREAD = "bg-selected-bold";

interface DotProps {
  readonly label: string;
  readonly className: string;
}

const Dot = ({ label, className }: DotProps) => (
  <span role="img" aria-label={label} className="grid size-4 place-items-center">
    <span className={cn("size-2 rounded-full", className)} />
  </span>
);

export const StatusMark = ({ status }: { readonly status: ActiveStatus }) => {
  switch (status) {
    case "waiting":
      return <Icon icon={WAITING.icon} role="img" aria-label="Needs your OK" className={WAITING.color} />;
    case "replying":
      return <Dot label="Replying" className="border-[1.5px] border-current text-subtle" />;
    case "failed":
      return <Icon icon={FAILED.icon} role="img" aria-label="Reply failed" className={FAILED.color} />;
    case "unread":
      return <Dot label="Unread" className={UNREAD} />;
  }
};

const ATTENTION_COLORS: Record<AttentionStatus, string> = {
  waiting: cn("bg-current", WAITING.color),
  failed: cn("bg-current", FAILED.color),
  unread: UNREAD,
};

export const AttentionDot = ({ status }: { readonly status: AttentionStatus }) => (
  <CornerDot className={ATTENTION_COLORS[status]} />
);
