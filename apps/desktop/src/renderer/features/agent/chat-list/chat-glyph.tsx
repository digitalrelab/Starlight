import { Alert02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatStatus } from "@starlight/client";
import { Icon, Spinner } from "@starlight/ui";
import { providerAppearance } from "#renderer/features/providers/provider-appearance.ts";

export const DraftGlyph = () => (
  <Icon icon={PencilEdit01Icon} role="img" aria-label="Draft" className="text-warning" />
);

interface Props {
  readonly provider: string;
  readonly status: ChatStatus;
  readonly drafted: boolean;
}

export const ChatGlyph = ({ provider, status, drafted }: Props) => {
  switch (status) {
    case "replying":
      return <Spinner label="Replying" className="-m-0.5 scale-75 text-brand" />;
    case "failed":
      return <Icon icon={Alert02Icon} role="img" aria-label="Reply failed" className="text-danger" />;
    case "unread":
      return (
        <span role="img" aria-label="Unread" className="grid size-4 place-items-center">
          <span className="size-2 rounded-full bg-selected-bold" />
        </span>
      );
    case "idle":
      return drafted ? <DraftGlyph /> : <Icon icon={providerAppearance(provider).icon} />;
  }
};
