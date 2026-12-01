import { Alert02Icon, Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, cn, FloatingBar, floatingBarEntrance, Icon, IconButton, Tooltip } from "@starlight/ui";

const SIDES = {
  top: "bottom-full mb-4",
  bottom: "top-full bottom-auto mt-4",
};

export type NoticeSide = keyof typeof SIDES;

interface Props {
  readonly side: NoticeSide;
  readonly message: string;
  readonly onRetry: (() => void) | undefined;
  readonly onDismiss: () => void;
}

export const ComposerNotice = ({ side, message, onRetry, onDismiss }: Props) => (
  <FloatingBar
    role="alert"
    className={cn("inset-x-0 z-floating mx-auto w-fit max-w-96 pl-3", SIDES[side], floatingBarEntrance)}
  >
    <Icon icon={Alert02Icon} className="mr-1 text-danger" />
    <Tooltip label={message}>
      <span className="min-w-0 truncate select-text">{message}</span>
    </Tooltip>
    {onRetry ? (
      <Button intent="secondary" className="ml-2 h-control-sm shrink-0 px-2" onClick={onRetry}>
        Try again
      </Button>
    ) : null}
    <IconButton size="sm" icon={Cancel01Icon} label="Dismiss" onClick={onDismiss} />
  </FloatingBar>
);
