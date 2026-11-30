import { Alert02Icon, Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, FloatingBar, Icon, IconButton } from "@starlight/ui";

interface Props {
  readonly message: string;
  readonly onRetry: (() => void) | undefined;
  readonly onDismiss: () => void;
}

export const ComposerNotice = ({ message, onRetry, onDismiss }: Props) => (
  <FloatingBar
    role="alert"
    className="inset-x-0 bottom-full z-floating mx-auto mb-2 w-fit max-w-full gap-2 py-1 pr-1 pl-3 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none starting:scale-95 starting:opacity-0"
  >
    <Icon icon={Alert02Icon} className="text-danger" />
    <p className="min-w-0 wrap-anywhere select-text">{message}</p>
    {onRetry ? (
      <Button intent="secondary" className="shrink-0" onClick={onRetry}>
        Try again
      </Button>
    ) : null}
    <IconButton icon={Cancel01Icon} label="Dismiss" onClick={onDismiss} />
  </FloatingBar>
);
