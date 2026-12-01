import type { AgentProcess, Approval, ChatMessage } from "@starlight/client";
import { useState } from "react";
import { formatShortNumber } from "#renderer/lib/format.ts";
import { ApprovalCard } from "./approvals/approval-card.tsx";
import { CompactButton } from "./compact-button.tsx";
import { ComposerTray } from "./composer-tray.tsx";
import { ContinueFreshButton } from "./continue-fresh-button.tsx";
import { EditNotice } from "./edit-notice.tsx";
import { isLive, newestTasks } from "./processes/chat-processes.ts";
import { TaskList } from "./processes/task-list.tsx";
import { TrayOffer } from "./tray-offer.tsx";

export type ChatOffer =
  | { readonly kind: "compact"; readonly contextTokens: number }
  | { readonly kind: "fresh" };

interface Content {
  readonly approvals: ReadonlyArray<Approval>;
  readonly processes: ReadonlyArray<AgentProcess>;
  readonly offer: ChatOffer | null;
  readonly edited: ChatMessage | undefined;
}

const EMPTY: Content = { approvals: [], processes: [], offer: null, edited: undefined };

interface Props extends Content {
  readonly chatId: string;
  readonly onDismissOffer: () => void;
}

export const ChatTray = ({ chatId, approvals, processes, offer, edited, onDismissOffer }: Props) => {
  const open =
    approvals.length > 0 || offer !== null || edited !== undefined || newestTasks(processes).some(isLive);
  const [shown, setShown] = useState<Content>({ approvals, processes, offer, edited });
  if (
    open &&
    (approvals !== shown.approvals ||
      processes !== shown.processes ||
      offer !== shown.offer ||
      edited !== shown.edited)
  ) {
    setShown({ approvals, processes, offer, edited });
  }
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [approval, ...others] = shown.approvals;
  const tasks = newestTasks(shown.processes);
  const shownOffer = approval ? null : shown.offer;
  const showsTasks = !approval && shownOffer === null && tasks.some(isLive);

  return (
    <ComposerTray
      open={open}
      contentKey={approval?.id ?? shownOffer?.kind ?? (showsTasks ? "tasks" : null)}
      notice={shown.edited ? <EditNotice message={shown.edited} processes={shown.processes} /> : null}
      onClosed={() => setShown(EMPTY)}
    >
      {approval ? <ApprovalCard chatId={chatId} approval={approval} others={others.length} /> : null}
      {shownOffer?.kind === "fresh" ? (
        <TrayOffer title="Continue with fresh context?" onDismiss={onDismissOffer}>
          <ContinueFreshButton chatId={chatId}>Continue</ContinueFreshButton>
        </TrayOffer>
      ) : null}
      {shownOffer?.kind === "compact" ? (
        <TrayOffer
          title="Compact to save usage?"
          detail={`${formatShortNumber(shownOffer.contextTokens)} tokens in context`}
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
