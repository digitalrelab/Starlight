import type { AgentProcess, Approval } from "@starlight/client";
import { useState } from "react";
import { ApprovalCard } from "./approvals/approval-card.tsx";
import { ComposerTray } from "./composer-tray.tsx";
import { isLive, newestTasks } from "./processes/chat-processes.ts";
import { TaskList } from "./processes/task-list.tsx";

interface Content {
  readonly approvals: ReadonlyArray<Approval>;
  readonly processes: ReadonlyArray<AgentProcess>;
}

const EMPTY: Content = { approvals: [], processes: [] };

interface Props extends Content {
  readonly chatId: string;
}

export const ChatTray = ({ chatId, approvals, processes }: Props) => {
  const open = approvals.length > 0 || newestTasks(processes).some(isLive);
  const [shown, setShown] = useState<Content>({ approvals, processes });
  if (open && (approvals !== shown.approvals || processes !== shown.processes)) {
    setShown({ approvals, processes });
  }
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [approval, ...others] = shown.approvals;
  const tasks = newestTasks(shown.processes);
  const showsTasks = !approval && tasks.some(isLive);

  return (
    <ComposerTray
      open={open}
      contentKey={approval?.id ?? (showsTasks ? "tasks" : null)}
      onClosed={() => setShown(EMPTY)}
    >
      {approval ? <ApprovalCard chatId={chatId} approval={approval} others={others.length} /> : null}
      {showsTasks ? (
        <TaskList chatId={chatId} tasks={tasks} openId={openTaskId} onOpenChange={setOpenTaskId} />
      ) : null}
    </ComposerTray>
  );
};
