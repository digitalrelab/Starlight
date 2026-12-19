import type { ApprovalAnswer } from "@starlight/client";
import { ChevronDownIcon, Icon } from "@starlight/icons";
import { Button, cn, Menu } from "@starlight/ui";
import type { MouseEvent, ReactNode } from "react";

interface ButtonProps {
  readonly disabled: boolean;
  readonly children?: ReactNode;
}

type ActionProps = ButtonProps &
  ({ readonly type: "submit" } | { readonly type: "button"; readonly onClick: (event: MouseEvent) => void });

export const ApprovalButton = (props: ActionProps) => {
  const { disabled, children } = props;
  const submit = props.type === "submit";
  const intent = submit ? "primary" : "secondary";
  return (
    <div className="flex">
      <Button
        type={props.type}
        intent={intent}
        disabled={disabled}
        className={cn("relative focus-visible:z-1", children && "rounded-r-none")}
        onClick={submit ? undefined : props.onClick}
      >
        {submit ? "Run command" : "Allow"}
      </Button>
      {children ? (
        <Menu.Root>
          <Menu.Trigger
            disabled={disabled}
            aria-label={submit ? "More ways to run" : "More ways to allow"}
            render={
              <Button
                type="button"
                intent={intent}
                className={cn(
                  "relative rounded-l-none px-1.5 focus-visible:z-1",
                  submit ? "border-l border-current/30" : "-ml-px",
                )}
              >
                <Icon icon={ChevronDownIcon} size={14} className={cn(!submit && "text-subtle")} />
              </Button>
            }
          />
          <Menu.Popup align="end">{children}</Menu.Popup>
        </Menu.Root>
      ) : null}
    </div>
  );
};

interface Props extends ButtonProps {
  readonly answerOnClick: (answer: ApprovalAnswer) => (event: MouseEvent) => void;
}

export const AllowButtons = ({ disabled, answerOnClick, children }: Props) => (
  <>
    <Button disabled={disabled} onClick={answerOnClick("deny")}>
      Don’t allow
    </Button>
    <ApprovalButton type="button" disabled={disabled} onClick={answerOnClick("allow")}>
      {children}
    </ApprovalButton>
  </>
);
