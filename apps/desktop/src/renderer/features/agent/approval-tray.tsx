import type { Approval } from "@starlight/client";
import { useState } from "react";
import { ApprovalCard } from "./approval-card.tsx";
import { ComposerTray } from "./composer-tray.tsx";

interface Props {
  readonly chatId: string;
  readonly approvals: ReadonlyArray<Approval>;
  readonly onHeightChange: (height: number) => void;
}

export const ApprovalTray = ({ chatId, approvals, onHeightChange }: Props) => {
  const open = approvals.length > 0;
  const [shown, setShown] = useState(approvals);
  if (open && approvals !== shown) setShown(approvals);
  const [approval, ...others] = shown;

  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <ComposerTray open={open} contentKey={approval?.id ?? null} onHeightChange={onHeightChange}>
      {approval ? (
        <ApprovalCard
          chatId={chatId}
          approval={approval}
          others={others.length}
          showsChanges={expanded === approval.id}
          onShowChanges={(shows) => setExpanded(shows ? approval.id : null)}
        />
      ) : null}
    </ComposerTray>
  );
};
