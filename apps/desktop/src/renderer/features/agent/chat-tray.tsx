import type { AgentProcess, Approval } from "@starlight/client";
import { useState } from "react";
import { ApprovalCard } from "./approvals/approval-card.tsx";
import { ComposerTray } from "./composer-tray.tsx";
import { FreshContextCard } from "./fresh-context-card.tsx";
import { isLive, newestTasks } from "./processes/chat-processes.ts";
import { TaskList } from "./processes/task-list.tsx";

interface Content {
  readonly approvals: ReadonlyArray<Approval>;
  readonly processes: ReadonlyArray<AgentProcess>;
  readonly freshOffer: string | null;
}

const EMPTY: Content = { approvals: [], processes: [], freshOffer: null };

interface Props extends Content {
  readonly chatId: string;
  readonly onDismissFresh: () => void;
}

export const ChatTray = ({ chatId, approvals, processes, freshOffer, onDismissFresh }: Props) => {
  const open = approvals.length > 0 || freshOffer !== null || newestTasks(processes).some(isLive);
  const [shown, setShown] = useState<Content>({ approvals, processes, freshOffer });
  if (
    open &&
    (approvals !== shown.approvals || processes !== shown.processes || freshOffer !== shown.freshOffer)
  ) {
    setShown({ approvals, processes, freshOffer });
  }
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [approval, ...others] = shown.approvals;
  const tasks = newestTasks(shown.processes);
  const showsOffer = !approval && shown.freshOffer !== null;
  const showsTasks = !approval && !showsOffer && tasks.some(isLive);

  return (
    <ComposerTray
      open={open}
      contentKey={approval?.id ?? shown.freshOffer ?? (showsTasks ? "tasks" : null)}
      onClosed={() => setShown(EMPTY)}
    >
      {approval ? <ApprovalCard chatId={chatId} approval={approval} others={others.length} /> : null}
      {showsOffer ? <FreshContextCard chatId={chatId} onDismiss={onDismissFresh} /> : null}
      {showsTasks ? (
        <TaskList chatId={chatId} tasks={tasks} openId={openTaskId} onOpenChange={setOpenTaskId} />
      ) : null}
    </ComposerTray>
  );
};
