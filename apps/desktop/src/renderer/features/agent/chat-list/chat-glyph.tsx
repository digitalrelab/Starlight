import { PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatStatus } from "@starlight/client";
import { Icon, type IconProps } from "@starlight/ui";
import { StatusMark } from "#renderer/features/agent/status-mark.tsx";

export const DRAFT_LABEL = "Draft";

export const DraftGlyph = () => (
  <Icon icon={PencilEdit01Icon} role="img" aria-label={DRAFT_LABEL} className="text-subtlest" />
);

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
