import type { AgentAction, Approval, ApprovalAnswer } from "@starlight/client";
import { Button, ScrollArea } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { type MouseEvent, useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import { reveal, revealLines } from "#renderer/lib/hidden-characters.ts";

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
}

export const ApprovalCard = ({ chatId, approval: { id, action, repeatable }, others }: Props) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation(mutations.answerApproval(chatId));
  const [showsChanges, setShowsChanges] = useState(false);
  const answerWith = (answer: ApprovalAnswer) => ({
    disabled: isPending,
    onClick: ({ detail }: MouseEvent) => {
      if (detail <= 1) mutate({ id, answer });
    },
  });

  return (
    <section
      aria-label="Needs your OK"
      className="mx-4 -mb-3 grid grid-rows-[1fr] transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none starting:grid-rows-[0fr]"
    >
      <div className="flex max-h-[min(24rem,35dvh)] min-h-0 flex-col gap-3 overflow-hidden rounded-t-xl border border-b-0 border-default bg-surface-raised/50 px-3 pt-3 pb-6">
        <div className="flex shrink-0 items-baseline gap-2">
          <span className="font-medium">{questionOf(action)}</span>
          {others > 0 ? (
            <span className="text-sm text-subtle">{formatNumber(others)} more waiting</span>
          ) : null}
          {action._tag === "Edit" && action.changes !== "" ? (
            <button
              type="button"
              className="ml-auto rounded-sm text-sm text-subtle focus-ring highlighted:text-default"
              onClick={() => setShowsChanges(!showsChanges)}
            >
              {showsChanges ? "Hide changes" : "Show changes"}
            </button>
          ) : null}
        </div>
        <div className="flex min-h-0 flex-col rounded-md bg-surface-sunken">
          <ScrollArea
            key={String(showsChanges)}
            contentClassName="flex flex-col gap-1 px-2.5 py-2 select-text"
          >
            <Details action={action} showsChanges={showsChanges} />
          </ScrollArea>
        </div>
        <div className="flex shrink-0 justify-end gap-2">
          <Button intent="secondary" {...answerWith("deny")}>
            Don’t allow
          </Button>
          {repeatable ? (
            <Button intent="secondary" {...answerWith("allowForChat")}>
              Allow for this chat
            </Button>
          ) : null}
          <Button intent="secondary" {...answerWith("allow")}>
            Allow
          </Button>
        </div>
      </div>
    </section>
  );
};
