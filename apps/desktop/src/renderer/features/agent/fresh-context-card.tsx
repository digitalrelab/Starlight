import { Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton } from "@starlight/ui";
import { ContinueFreshButton } from "./continue-fresh-button.tsx";

const TITLE = "Continue with fresh context?";

interface Props {
  readonly chatId: string;
  readonly onDismiss: () => void;
}

export const FreshContextCard = ({ chatId, onDismiss }: Props) => (
  <section aria-label={TITLE} className="flex items-center gap-1 py-2 pr-2 pl-4">
    <h2 className="min-w-0 flex-1 truncate">{TITLE}</h2>
    <ContinueFreshButton chatId={chatId}>Continue</ContinueFreshButton>
    <IconButton icon={Cancel01Icon} label="Not now" onClick={onDismiss} />
  </section>
);
