import type { AgentAction, Approval, ApprovalAnswer } from "@starlight/client";
import { Button, Collapsible, ScrollArea } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { MouseEvent } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal, revealLines } from "#renderer/lib/hidden-characters.ts";

const CODE = "font-mono text-sm break-all whitespace-pre-wrap select-text";

const Details = ({ action }: { readonly action: AgentAction }) => {
  switch (action._tag) {
    case "Command":
      return (
        <>
          <span className="font-medium">Run this command?</span>
          <ScrollArea className="max-h-48">
            <pre className={CODE}>{revealLines(action.command)}</pre>
          </ScrollArea>
          <span className="text-sm break-all text-subtle">In {reveal(action.directory)}</span>
        </>
      );
    case "Read":
      return (
        <>
          <span className="font-medium">Read this file outside the project?</span>
          <span className={CODE}>{reveal(action.file)}</span>
        </>
      );
    case "Edit":
      return (
        <>
          <span className="font-medium">
            {action.files.length === 1 ? "Edit this file?" : `Edit these ${action.files.length} files?`}
          </span>
          <ScrollArea className="max-h-32">
            {action.files.map((file) => (
              <div key={file} className={CODE}>
                {reveal(file)}
              </div>
            ))}
          </ScrollArea>
          <Collapsible.Root>
            <Collapsible.Summary className="-ml-1.5 text-sm text-subtle">Show changes</Collapsible.Summary>
            <Collapsible.Panel>
              <ScrollArea className="max-h-64">
                <pre className={CODE}>{revealLines(action.changes)}</pre>
              </ScrollArea>
            </Collapsible.Panel>
          </Collapsible.Root>
        </>
      );
  }
};

interface Props {
  readonly chatId: string;
  readonly approval: Approval;
}

export const ApprovalCard = ({ chatId, approval: { id, action, repeatable } }: Props) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation(mutations.answerApproval(chatId));
  const answerWith = (answer: ApprovalAnswer) => ({
    disabled: isPending,
    onClick: ({ detail }: MouseEvent) => {
      if (detail <= 1) mutate({ id, answer });
    },
  });

  return (
    <section
      aria-label="Needs your OK"
      className="mx-3 -mb-3 grid grid-rows-[1fr] transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none starting:grid-rows-[0fr]"
    >
      <div className="flex min-h-0 flex-col gap-2 overflow-hidden rounded-t-xl border border-b-0 border-default bg-surface-sunken px-3 pt-3 pb-6">
        <Details action={action} />
        <div className="flex flex-wrap justify-end gap-1">
          <Button {...answerWith("deny")}>Don’t allow</Button>
          {repeatable ? <Button {...answerWith("allowForChat")}>Allow for this chat</Button> : null}
          <Button intent="secondary" {...answerWith("allow")}>
            Allow
          </Button>
        </div>
      </div>
    </section>
  );
};
