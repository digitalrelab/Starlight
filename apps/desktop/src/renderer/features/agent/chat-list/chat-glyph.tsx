import { Alert02Icon, HelpCircleIcon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatStatus } from "@starlight/client";
import { Icon } from "@starlight/ui";
import { providerAppearance } from "#renderer/features/providers/provider-appearance.ts";

export const DraftGlyph = () => (
  <Icon icon={PencilEdit01Icon} role="img" aria-label="Draft" className="text-warning" />
);

export const StatusMark = ({ status }: { readonly status: Exclude<ChatStatus, "idle"> }) => {
  switch (status) {
    case "waiting":
      return <Icon icon={HelpCircleIcon} role="img" aria-label="Needs your OK" className="text-warning" />;
    case "replying":
      return (
        <span
          role="img"
          aria-label="Replying"
          className="m-0.5 size-3 animate-spin rounded-full border-[1.5px] border-current/25 border-t-current text-brand motion-reduce:animate-none"
        />
      );
    case "failed":
      return <Icon icon={Alert02Icon} role="img" aria-label="Reply failed" className="text-danger" />;
    case "unread":
      return (
        <span role="img" aria-label="Unread" className="grid size-4 place-items-center">
          <span className="size-2 rounded-full bg-selected-bold" />
        </span>
      );
  }
};

interface Props {
  readonly provider: string;
  readonly status: ChatStatus;
  readonly drafted: boolean;
}

export const ChatGlyph = ({ provider, status, drafted }: Props) => {
  if (status !== "idle") return <StatusMark status={status} />;
  return drafted ? <DraftGlyph /> : <Icon icon={providerAppearance(provider).icon} />;
};
