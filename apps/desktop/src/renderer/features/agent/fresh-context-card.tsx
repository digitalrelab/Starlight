import { RefreshIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Button } from "@starlight/ui";
import { TrayCard } from "./approvals/tray-card.tsx";
import { ContinueFreshButton } from "./continue-fresh-button.tsx";

interface Props {
  readonly chatId: string;
  readonly onDismiss: () => void;
}

export const FreshContextCard = ({ chatId, onDismiss }: Props) => (
  <TrayCard.Root
    actions={
      <>
        <Button onClick={onDismiss}>Not now</Button>
        <ContinueFreshButton chatId={chatId}>Continue</ContinueFreshButton>
      </>
    }
  >
    <TrayCard.Header
      icon={RefreshIcon}
      tile="bg-neutral text-default"
      title="Continue with fresh context?"
      description="Your chat and files stay the same. The agent may miss details, but can look up earlier messages."
      others={0}
    />
  </TrayCard.Root>
);
