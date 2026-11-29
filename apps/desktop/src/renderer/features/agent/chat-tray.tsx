import type { Approval, ChatQueue } from "@starlight/client";
import { memo, type RefObject, useState } from "react";
import { formatCount } from "#renderer/lib/format.ts";
import { ApprovalCard } from "./approvals/approval-card.tsx";
import { ComposerTray } from "./composer-tray.tsx";
import type { ComposerHandle } from "./composer.tsx";
import { QueueList } from "./queue-list.tsx";

interface Props {
  readonly chatId: string;
  readonly approvals: ReadonlyArray<Approval>;
  readonly queue: ChatQueue;
  readonly replying: boolean;
  readonly composer: RefObject<ComposerHandle | null>;
  readonly onHeightChange: (height: number) => void;
}

export const ChatTray = memo(({ chatId, approvals, queue, replying, composer, onHeightChange }: Props) => {
  const open = approvals.length > 0 || queue.messages.length > 0;
  const [shown, setShown] = useState({ approvals, queue });
  if (open && (approvals !== shown.approvals || queue !== shown.queue)) setShown({ approvals, queue });
  const [approval, ...others] = shown.approvals;
  const queued = shown.queue.messages.length;

  return (
    <ComposerTray
      open={open}
      motion={approval ? "reveal" : "slide"}
      contentKey={approval?.id ?? (queued > 0 ? "queue" : null)}
      onHeightChange={onHeightChange}
      onClosed={() => setShown({ approvals, queue })}
    >
      {approval ? (
        <>
          <ApprovalCard chatId={chatId} approval={approval} others={others.length} />
          {queued > 0 ? (
            <p className="border-t border-default px-4 py-2 text-sm text-subtlest">
              {formatCount(queued, "message")} queued
            </p>
          ) : null}
        </>
      ) : queued > 0 ? (
        <QueueList chatId={chatId} queue={shown.queue} replying={replying} composer={composer} />
      ) : null}
    </ComposerTray>
  );
});
