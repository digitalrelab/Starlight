import { ArrowDown01Icon, PencilEdit01Icon, TickDouble02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentAction, Approval, ApprovalAnswer } from "@starlight/client";
import { Button, cn, Icon, Menu, ScrollArea } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { MouseEvent } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import { reveal, revealLines } from "#renderer/lib/hidden-characters.ts";
import { ACCESS_LABELS, useSetAccess } from "./access.ts";

const CODE = "font-mono text-sm break-all whitespace-pre-wrap";

const questionOf = (action: AgentAction) => {
  switch (action._tag) {
    case "Command":
      return "Run this command?";
    case "Read":
      return "Read this file outside the project?";
    case "Edit":
      return action.files.length === 1
        ? "Edit this file?"
        : `Edit these ${formatCount(action.files.length, "file")}?`;
  }
};

interface DetailsProps {
  readonly action: AgentAction;
  readonly showsChanges: boolean;
}

const Details = ({ action, showsChanges }: DetailsProps) => {
  switch (action._tag) {
    case "Command":
      return (
        <>
          <pre className={CODE}>{revealLines(action.command)}</pre>
          <p className="text-sm break-all text-subtle">In {reveal(action.directory)}</p>
        </>
      );
    case "Read":
      return <p className={CODE}>{reveal(action.file)}</p>;
    case "Edit":
      return (
        <>
          {showsChanges && action.files.length > 1
            ? null
            : action.files.map((file) => (
                <p key={file} className={CODE}>
                  {reveal(file)}
                </p>
              ))}
          {showsChanges ? <pre className={CODE}>{revealLines(action.changes)}</pre> : null}
        </>
      );
  }
};

interface Props {
  readonly chatId: string;
  readonly approval: Approval;
  readonly others: number;
  readonly showsChanges: boolean;
  readonly onShowChanges: (shows: boolean) => void;
}

export const ApprovalCard = ({
  chatId,
  approval: { id, action, automatic },
  others,
  showsChanges,
  onShowChanges,
}: Props) => {
  const { mutations } = useStarlight();
  const answer = useMutation({
    ...mutations.answerApproval(chatId),
    meta: { failure: "Couldn’t send your answer" },
  });
  const setAccess = useSetAccess();
  const disabled = answer.isPending || setAccess.isPending;
  const answerWith = (choice: ApprovalAnswer) => ({
    disabled,
    onClick: ({ detail }: MouseEvent) => {
      if (detail <= 1) answer.mutate({ id, answer: choice });
    },
  });
  const canRepeat = action._tag === "Command";
  const hasMenu = canRepeat || automatic;

  return (
    <section
      aria-label="Needs your OK"
      className="pointer-events-auto relative flex max-h-[min(24rem,35dvh)] flex-col gap-3 px-3 pt-3 pb-6"
    >
      <div className="flex shrink-0 items-baseline gap-2">
        <span className="font-medium">{questionOf(action)}</span>
        {others > 0 ? <span className="text-sm text-subtle">{formatNumber(others)} more waiting</span> : null}
        {action._tag === "Edit" && action.changes !== "" ? (
          <button
            type="button"
            className="ml-auto rounded-sm text-sm text-subtle focus-ring highlighted:text-default"
            onClick={() => onShowChanges(!showsChanges)}
          >
            {showsChanges ? "Hide changes" : "Show changes"}
          </button>
        ) : null}
      </div>
      <ScrollArea key={String(showsChanges)} contentClassName="flex flex-col gap-1 select-text">
        <Details action={action} showsChanges={showsChanges} />
      </ScrollArea>
      <div className="flex shrink-0 justify-end gap-1">
        <Button {...answerWith("deny")}>Don’t allow</Button>
        <div className="flex">
          <Button
            intent="secondary"
            className={cn("relative focus-visible:z-1", hasMenu && "rounded-r-none")}
            {...answerWith("allow")}
          >
            Allow
          </Button>
          {hasMenu ? (
            <Menu.Root>
              <Menu.Trigger
                disabled={disabled}
                aria-label="More ways to allow"
                render={
                  <Button
                    intent="secondary"
                    className="relative -ml-px rounded-l-none px-1.5 focus-visible:z-1"
                  >
                    <Icon icon={ArrowDown01Icon} size={14} className="text-subtle" />
                  </Button>
                }
              />
              <Menu.Popup align="end">
                {canRepeat ? (
                  <Menu.Item
                    icon={TickDouble02Icon}
                    onClick={() => answer.mutate({ id, answer: "allowRepeats" })}
                  >
                    Don’t ask again for this command
                  </Menu.Item>
                ) : (
                  <Menu.Item icon={PencilEdit01Icon} onClick={() => setAccess.mutate("edit")}>
                    {ACCESS_LABELS.edit} in all chats
                  </Menu.Item>
                )}
              </Menu.Popup>
            </Menu.Root>
          ) : null}
        </div>
      </div>
    </section>
  );
};
