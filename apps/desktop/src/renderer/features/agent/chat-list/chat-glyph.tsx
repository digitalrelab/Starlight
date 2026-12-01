import { Icon, type IconProps, PencilIcon } from "@starlight/icons";
import type { ActiveStatus } from "#renderer/features/agent/chat-status.ts";
import { StatusMark } from "#renderer/features/agent/status-mark.tsx";

export const DRAFT_LABEL = "Draft";

export const DraftGlyph = () => (
  <Icon icon={PencilIcon} role="img" aria-label={DRAFT_LABEL} className="text-subtlest" />
);

interface Props {
  readonly status: ActiveStatus | undefined;
  readonly drafted: boolean;
  readonly idleIcon: IconProps["icon"] | undefined;
}

export const ChatGlyph = ({ status, drafted, idleIcon }: Props) => {
  if (status) return <StatusMark status={status} />;
  if (drafted) return <DraftGlyph />;
  return idleIcon ? <Icon icon={idleIcon} /> : <span className="size-4" />;
};
