import type { ApprovalAnswer } from "@starlight/client";
import { ChevronDownIcon, Icon } from "@starlight/icons";
import { Button, cn, Menu } from "@starlight/ui";
import type { MouseEvent, ReactNode } from "react";

interface Props {
  readonly disabled: boolean;
  readonly answerOnClick: (answer: ApprovalAnswer) => (event: MouseEvent) => void;
  readonly children?: ReactNode;
  readonly action?: "allow" | "run";
  readonly ready?: boolean;
}

export const AllowButtons = ({
  disabled,
  answerOnClick,
  children,
  action = "allow",
  ready = true,
}: Props) => {
  const run = action === "run";
  const intent = run ? "primary" : "secondary";
  const blocked = disabled || !ready;
  return (
    <>
      <Button type="button" disabled={disabled} onClick={answerOnClick("deny")}>
        {run ? "Decline" : "Don’t allow"}
      </Button>
      <div className="flex">
        <Button
          type={run ? "submit" : "button"}
          intent={intent}
          disabled={blocked}
          className={cn("relative focus-visible:z-1", children && "rounded-r-none")}
          onClick={run ? undefined : answerOnClick("allow")}
        >
          {run ? "Run command" : "Allow"}
        </Button>
        {children ? (
          <Menu.Root>
            <Menu.Trigger
              disabled={blocked}
              aria-label={run ? "More ways to run" : "More ways to allow"}
              render={
                <Button
                  type="button"
                  intent={intent}
                  className={cn(
                    "relative rounded-l-none px-1.5 focus-visible:z-1",
                    run ? "border-l border-current/30" : "-ml-px",
                  )}
                >
                  <Icon icon={ChevronDownIcon} size={14} className={cn(!run && "text-subtle")} />
                </Button>
              }
            />
            <Menu.Popup align="end">{children}</Menu.Popup>
          </Menu.Root>
        ) : null}
      </div>
    </>
  );
};
