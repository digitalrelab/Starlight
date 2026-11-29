import type { Approval } from "@starlight/client";
import { useEffect, useState } from "react";
import { ComposerTray } from "#renderer/features/agent/composer-tray.tsx";
import { GLIDE_MS } from "#renderer/lib/glide.ts";
import { CommandCard } from "./command-card.tsx";
import { EditCard } from "./edit-card.tsx";
import { ReadCard } from "./read-card.tsx";
import { SecretCard } from "./secret-card.tsx";

interface CardProps {
  readonly chatId: string;
  readonly approval: Approval;
  readonly others: number;
}

const ApprovalCard = ({ approval: { id, action, automatic }, ...props }: CardProps) => {
  switch (action._tag) {
    case "Command":
      return <CommandCard {...props} id={id} action={action} />;
    case "Read":
      return <ReadCard {...props} id={id} action={action} />;
    case "Edit":
      return <EditCard {...props} id={id} action={action} automatic={automatic} />;
    case "SecretCommand":
      return <SecretCard {...props} id={id} action={action} />;
  }
};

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
  useEffect(() => {
    if (open) return;
    const closed = setTimeout(() => setShown([]), GLIDE_MS);
    return () => clearTimeout(closed);
  }, [open]);

  return (
    <ComposerTray open={open} contentKey={approval?.id ?? null} onHeightChange={onHeightChange}>
      {approval ? <ApprovalCard chatId={chatId} approval={approval} others={others.length} /> : null}
    </ComposerTray>
  );
};
