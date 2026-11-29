import type { Approval } from "@starlight/client";
import { useState } from "react";
import { ApprovalCard } from "./approval-card.tsx";
import { ComposerTray } from "./composer-tray.tsx";
import { SecretCard } from "./secret-card.tsx";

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

  const cardOf = ({ id, action, automatic }: Approval) =>
    action._tag === "SecretCommand" ? (
      <SecretCard
        key={open ? "open" : "closed"}
        chatId={chatId}
        id={id}
        action={action}
        others={others.length}
      />
    ) : (
      <ApprovalCard
        chatId={chatId}
        id={id}
        action={action}
        automatic={automatic}
        others={others.length}
        showsChanges={expanded === id}
        onShowChanges={(shows) => setExpanded(shows ? id : null)}
      />
    );

  return (
    <ComposerTray open={open} contentKey={approval?.id ?? null} onHeightChange={onHeightChange}>
      {approval ? cardOf(approval) : null}
    </ComposerTray>
  );
};
