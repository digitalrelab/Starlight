import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ApprovalAnswer } from "@starlight/client";
import { Button, cn, Icon, Menu } from "@starlight/ui";
import type { MouseEvent, ReactNode } from "react";

interface Props {
  readonly disabled: boolean;
  readonly answerOnClick: (answer: ApprovalAnswer) => (event: MouseEvent) => void;
  readonly children?: ReactNode;
}

export const AllowButtons = ({ disabled, answerOnClick, children }: Props) => (
  <>
    <Button disabled={disabled} onClick={answerOnClick("deny")}>
      Don’t allow
    </Button>
    <div className="flex">
      <Button
        intent="secondary"
        disabled={disabled}
        className={cn("relative focus-visible:z-1", children && "rounded-r-none")}
        onClick={answerOnClick("allow")}
      >
        Allow
      </Button>
      {children ? (
        <Menu.Root>
          <Menu.Trigger
            disabled={disabled}
            aria-label="More ways to allow"
            render={
              <Button intent="secondary" className="relative -ml-px rounded-l-none px-1.5 focus-visible:z-1">
                <Icon icon={ArrowDown01Icon} size={14} className="text-subtle" />
              </Button>
            }
          />
          <Menu.Popup align="end">{children}</Menu.Popup>
        </Menu.Root>
      ) : null}
    </div>
  </>
);
