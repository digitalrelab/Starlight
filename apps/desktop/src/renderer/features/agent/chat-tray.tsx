import type { AgentProcess, Approval } from "@starlight/client";
import { useState } from "react";
import { formatCompactNumber } from "#renderer/lib/format.ts";
import { ApprovalCard } from "./approvals/approval-card.tsx";
import { CompactButton } from "./compact-button.tsx";
import { ComposerTray } from "./composer-tray.tsx";
import { ContinueFreshButton } from "./continue-fresh-button.tsx";
import { isLive, newestTasks } from "./processes/chat-processes.ts";
import { TaskList } from "./processes/task-list.tsx";
import { TrayOffer } from "./tray-offer.tsx";

export type ChatOffer = "compact" | "fresh";

interface Content {
  readonly approvals: ReadonlyArray<Approval>;
  readonly processes: ReadonlyArray<AgentProcess>;
  readonly offer: ChatOffer | null;
  readonly contextTokens: number | null;
}

const EMPTY: Content = { approvals: [], processes: [], offer: null, contextTokens: null };

interface Props extends Content {
  readonly chatId: string;
  readonly onDismissOffer: () => void;
}

export const ChatTray = ({ chatId, approvals, processes, offer, contextTokens, onDismissOffer }: Props) => {
  const open = approvals.length > 0 || offer !== null || newestTasks(processes).some(isLive);
  const [shown, setShown] = useState<Content>({ approvals, processes, offer, contextTokens });
  if (
    open &&
    (approvals !== shown.approvals ||
      processes !== shown.processes ||
      offer !== shown.offer ||
      contextTokens !== shown.contextTokens)
  ) {
    setShown({ approvals, processes, offer, contextTokens });
  }
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [approval, ...others] = shown.approvals;
  const tasks = newestTasks(shown.processes);
  const shownOffer = approval ? null : shown.offer;
  const showsTasks = !approval && shownOffer === null && tasks.some(isLive);

  return (
    <ComposerTray
      open={open}
      contentKey={approval?.id ?? shownOffer ?? (showsTasks ? "tasks" : null)}
      onClosed={() => setShown(EMPTY)}
    >
      {approval ? <ApprovalCard chatId={chatId} approval={approval} others={others.length} /> : null}
      {shownOffer === "fresh" ? (
        <TrayOffer title="Continue with fresh context?" onDismiss={onDismissOffer}>
          <ContinueFreshButton chatId={chatId}>Continue</ContinueFreshButton>
        </TrayOffer>
      ) : null}
      {shownOffer === "compact" && shown.contextTokens !== null ? (
        <TrayOffer
          title="Compact to save usage?"
          detail={`${formatCompactNumber(shown.contextTokens)} tokens in context`}
          onDismiss={onDismissOffer}
        >
          <CompactButton chatId={chatId} />
        </TrayOffer>
      ) : null}
      {showsTasks ? (
        <TaskList chatId={chatId} tasks={tasks} openId={openTaskId} onOpenChange={setOpenTaskId} />
      ) : null}
    </ComposerTray>
  );
};
