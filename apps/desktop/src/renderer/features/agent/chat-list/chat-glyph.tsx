import { PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatStatus } from "@starlight/client";
import { cn, Icon, type IconProps } from "@starlight/ui";
import { FAILED, WAITING } from "#renderer/features/agent/status-looks.ts";

interface DotProps {
  readonly label: string;
  readonly className: string;
}

const Dot = ({ label, className }: DotProps) => (
  <span role="img" aria-label={label} className="grid size-4 place-items-center">
    <span className={cn("size-2 rounded-full", className)} />
  </span>
);

export const DraftGlyph = () => (
  <Icon icon={PencilEdit01Icon} role="img" aria-label="Draft" className="text-subtlest" />
);

const StatusMark = ({ status }: { readonly status: Exclude<ChatStatus, "idle"> }) => {
  switch (status) {
    case "waiting":
      return <Icon icon={WAITING.icon} role="img" aria-label="Needs your OK" className={WAITING.color} />;
    case "replying":
      return <Dot label="Replying" className="border-[1.5px] border-current text-subtle" />;
    case "failed":
      return <Icon icon={FAILED.icon} role="img" aria-label="Reply failed" className={FAILED.color} />;
    case "unread":
      return <Dot label="Unread" className="bg-selected-bold" />;
  }
};

interface Props {
  readonly status: ChatStatus;
  readonly drafted: boolean;
  readonly idleIcon: IconProps["icon"] | undefined;
}

export const ChatGlyph = ({ status, drafted, idleIcon }: Props) => {
  if (status !== "idle") return <StatusMark status={status} />;
  if (drafted) return <DraftGlyph />;
  return idleIcon ? <Icon icon={idleIcon} /> : <span className="size-4" />;
};
