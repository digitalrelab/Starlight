import type { AgentProcess, Approval } from "@starlight/client";
import { useState } from "react";
import { ApprovalCard } from "./approvals/approval-card.tsx";
import { ComposerTray } from "./composer-tray.tsx";
import { runningTasks } from "./processes/chat-processes.ts";
import { TaskList } from "./processes/task-list.tsx";

interface Content {
  readonly approvals: ReadonlyArray<Approval>;
  readonly processes: ReadonlyArray<AgentProcess>;
}

const EMPTY: Content = { approvals: [], processes: [] };

interface Props extends Content {
  readonly chatId: string;
  readonly onHeightChange: (height: number) => void;
}

export const ChatTray = ({ chatId, approvals, processes, onHeightChange }: Props) => {
  const open = approvals.length > 0 || runningTasks(processes).length > 0;
  const [shown, setShown] = useState<Content>({ approvals, processes });
  if (open && (approvals !== shown.approvals || processes !== shown.processes)) {
    setShown({ approvals, processes });
  }
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [approval, ...others] = shown.approvals;
  const tasks = runningTasks(shown.processes);

  return (
    <ComposerTray
      open={open}
      contentKey={approval?.id ?? (tasks.length > 0 ? "tasks" : null)}
      onHeightChange={onHeightChange}
      onClosed={() => setShown(EMPTY)}
    >
      {approval ? <ApprovalCard chatId={chatId} approval={approval} others={others.length} /> : null}
      {!approval && tasks.length > 0 ? (
        <TaskList chatId={chatId} tasks={tasks} openId={openTaskId} onOpenChange={setOpenTaskId} />
      ) : null}
    </ComposerTray>
  );
};
