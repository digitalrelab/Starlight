import type { AgentProcess } from "@starlight/client";
import { Collapsible, ScrollArea } from "@starlight/ui";
import { useRef } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { SmoothHeight } from "#renderer/lib/smooth-height.tsx";
import { isLive } from "./chat-processes.ts";
import { ProcessRow, ProcessTrigger } from "./process-row.tsx";
import { Terminal } from "./terminal.tsx";
import { useLiveOutput } from "./use-live-output.ts";

interface TaskProps {
  readonly chatId: string;
  readonly task: AgentProcess;
  readonly open: boolean;
  readonly onToggle: () => void;
}

const Task = ({ chatId, task, open, onToggle }: TaskProps) => {
  const terminal = useLiveOutput(chatId, task, open);
  return (
    <Collapsible.Root open={open} onOpenChange={onToggle}>
      <ProcessRow
        chatId={chatId}
        process={task}
        trigger={<Collapsible.Trigger render={<ProcessTrigger name={task.name} />} />}
      >
        <Collapsible.Panel>
          <SmoothHeight trigger={terminal.output}>
            <div className="flex max-h-60 shrink-0 flex-col">
              <Terminal {...terminal} contentClassName="pr-2.5 pb-2 pl-8" />
            </div>
          </SmoothHeight>
        </Collapsible.Panel>
      </ProcessRow>
    </Collapsible.Root>
  );
};

interface Props {
  readonly chatId: string;
  readonly tasks: ReadonlyArray<AgentProcess>;
  readonly openId: string | null;
  readonly onOpenChange: (id: string | null) => void;
}

export const TaskList = ({ chatId, tasks, openId, onOpenChange }: Props) => {
  const { queries, queryClient } = useStarlight();
  const requestedId = useRef<string | null>(null);

  const toggle = async (id: string) => {
    const nextId = id === openId ? null : id;
    requestedId.current = nextId;
    if (nextId !== null) await queryClient.prefetchQuery(queries.processOutput(chatId, nextId));
    if (requestedId.current === nextId) onOpenChange(nextId);
  };

  return (
    <ScrollArea>
      <SmoothHeight trigger={tasks[0]?.id}>
        <ul aria-label="Running tasks" className="flex flex-col py-1.5">
          {tasks.map((task) => (
            <Collapsible.Root key={task.id} open={isLive(task)} render={<li className="empty:hidden" />}>
              <Collapsible.Panel>
                <div className="px-2 py-0.5">
                  <Task
                    chatId={chatId}
                    task={task}
                    open={task.id === openId}
                    onToggle={() => void toggle(task.id)}
                  />
                </div>
              </Collapsible.Panel>
            </Collapsible.Root>
          ))}
        </ul>
      </SmoothHeight>
    </ScrollArea>
  );
};
