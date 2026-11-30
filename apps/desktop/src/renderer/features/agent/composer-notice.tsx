import { Alert02Icon, Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, cn, FloatingBar, floatingBarEntrance, Icon, IconButton, Tooltip } from "@starlight/ui";

const ICON_SIZE = 12;

interface Props {
  readonly message: string;
  readonly onRetry: (() => void) | undefined;
  readonly onDismiss: () => void;
}

export const ComposerNotice = ({ message, onRetry, onDismiss }: Props) => (
  <FloatingBar
    role="alert"
    className={cn(
      "inset-x-0 bottom-full z-floating mx-auto mb-1 h-6 w-fit max-w-80 gap-0.5 rounded-full p-0 pr-0.5 pl-2 text-sm",
      floatingBarEntrance,
    )}
  >
    <Icon icon={Alert02Icon} size={ICON_SIZE} className="text-danger" />
    <Tooltip label={message}>
      <span className="min-w-0 truncate px-1 select-text">{message}</span>
    </Tooltip>
    {onRetry ? (
      <Button className="h-5 shrink-0 rounded-full px-1.5 text-sm" onClick={onRetry}>
        Retry
      </Button>
    ) : null}
    <IconButton
      icon={<Icon icon={Cancel01Icon} size={ICON_SIZE} />}
      label="Dismiss"
      className="size-5"
      onClick={onDismiss}
    />
  </FloatingBar>
);
