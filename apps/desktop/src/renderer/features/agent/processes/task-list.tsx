import type { AgentProcess } from "@starlight/client";
import { ScrollArea } from "@starlight/ui";
import { ComposerTrayTop } from "#renderer/features/agent/composer-tray.tsx";
import { LiveTerminal } from "./live-terminal.tsx";
import { ProcessRow, ProcessTrigger } from "./process-row.tsx";

interface Props {
  readonly chatId: string;
  readonly tasks: ReadonlyArray<AgentProcess>;
  readonly openId: string | null;
  readonly onOpenChange: (id: string | null) => void;
}

export const TaskList = ({ chatId, tasks, openId, onOpenChange }: Props) => (
  <section aria-label="Running tasks" className="flex max-h-[min(30rem,50dvh)] flex-col">
    <ComposerTrayTop>
      <ScrollArea contentClassName="p-1">
        <ul className="flex flex-col gap-1">
          {tasks.map((task) => {
            const open = task.id === openId;
            return (
              <ProcessRow
                key={task.id}
                chatId={chatId}
                process={task}
                trigger={
                  <ProcessTrigger
                    name={task.name}
                    aria-expanded={open}
                    onClick={() => onOpenChange(open ? null : task.id)}
                  />
                }
              >
                {open ? (
                  <div className="flex max-h-60 flex-col">
                    <LiveTerminal chatId={chatId} process={task} contentClassName="pr-2.5 pb-2 pl-8" />
                  </div>
                ) : null}
              </ProcessRow>
            );
          })}
        </ul>
      </ScrollArea>
    </ComposerTrayTop>
  </section>
);
