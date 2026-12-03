import type { AgentProcess, Approval, ChatMessage } from "@starlight/client";
import { useState } from "react";
import { formatShortNumber } from "#renderer/lib/format.ts";
import { ApprovalCard } from "./approvals/approval-card.tsx";
import { CompactButton } from "./compact-button.tsx";
import { ComposerTray } from "./composer-tray.tsx";
import { ContinueFreshButton } from "./continue-fresh-button.tsx";
import { EditNotice } from "./edit-notice.tsx";
import { isLive, newestTasks } from "./processes/chat-processes.ts";
import { QuestionCard, QuestionNotice } from "./questions/question-card.tsx";
import { type Asking, useQuestionIndex } from "./questions/use-asking.ts";
import { TaskList } from "./processes/task-list.tsx";
import { TrayOffer } from "./tray-offer.tsx";

export type ChatOffer =
  | { readonly kind: "compact"; readonly contextTokens: number }
  | { readonly kind: "fresh" };

interface Content {
  readonly approvals: ReadonlyArray<Approval>;
  readonly asking: Asking | undefined;
  readonly processes: ReadonlyArray<AgentProcess>;
  readonly offer: ChatOffer | null;
  readonly edited: ChatMessage | undefined;
}

const EMPTY: Content = { approvals: [], asking: undefined, processes: [], offer: null, edited: undefined };

const isApproval = ({ action }: Approval) => action._tag !== "Questions";

export const asksForSecrets = (approvals: ReadonlyArray<Approval>) =>
  approvals.find(isApproval)?.action._tag === "SecretCommand";

interface Props extends Content {
  readonly chatId: string;
  readonly onDismissOffer: () => void;
}

export const ChatTray = ({ chatId, approvals, asking, processes, offer, edited, onDismissOffer }: Props) => {
  const open =
    approvals.length > 0 || offer !== null || edited !== undefined || newestTasks(processes).some(isLive);
  const [shown, setShown] = useState<Content>({ approvals, asking, processes, offer, edited });
  if (
    open &&
    (approvals !== shown.approvals ||
      asking !== shown.asking ||
      processes !== shown.processes ||
      offer !== shown.offer ||
      edited !== shown.edited)
  ) {
    setShown({ approvals, asking, processes, offer, edited });
  }
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [approval, ...others] = shown.approvals.filter(isApproval);
  const shownAsking = shown.asking;
  const asks = shownAsking !== undefined;
  const questionIndex = useQuestionIndex(shownAsking);
  const tasks = newestTasks(shown.processes);
  const shownOffer = approval || asks ? null : shown.offer;
  const showsTasks = !approval && !asks && shownOffer === null && tasks.some(isLive);
  const askingKey = shownAsking?.open ? `question ${questionIndex}` : "questions";

  return (
    <ComposerTray
      open={open}
      framed={approval?.action._tag === "SecretCommand"}
      contentKey={
        approval?.id ?? (asks ? askingKey : null) ?? shownOffer?.kind ?? (showsTasks ? "tasks" : null)
      }
      notice={shown.edited ? <EditNotice message={shown.edited} processes={shown.processes} /> : null}
      onClosed={() => setShown(EMPTY)}
    >
      {approval ? <ApprovalCard chatId={chatId} approval={approval} others={others.length} /> : null}
      {shownAsking?.open ? <QuestionCard asking={shownAsking} /> : null}
      {shownAsking && !shownAsking.open ? <QuestionNotice asking={shownAsking} /> : null}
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
