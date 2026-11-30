import type { Approval } from "@starlight/client";
import { useState } from "react";
import { ComposerTray } from "#renderer/features/agent/composer-tray.tsx";
import { CloudflareChangeCard } from "./cloudflare-change-card.tsx";
import { CommandCard } from "./command-card.tsx";
import { EditCard } from "./edit-card.tsx";
import { ReadCard } from "./read-card.tsx";
import { SecretCard } from "./secret-card.tsx";

interface ApprovalCardProps {
  readonly chatId: string;
  readonly approval: Approval;
  readonly others: number;
}

const ApprovalCard = ({ approval: { id, action, automatic }, ...props }: ApprovalCardProps) => {
  switch (action._tag) {
    case "Command":
      return <CommandCard {...props} id={id} action={action} />;
    case "Read":
      return <ReadCard {...props} id={id} action={action} />;
    case "Edit":
      return <EditCard {...props} id={id} action={action} automatic={automatic} />;
    case "SecretCommand":
      return <SecretCard {...props} id={id} action={action} />;
    case "CloudflareChange":
      return <CloudflareChangeCard {...props} id={id} action={action} />;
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

  return (
    <ComposerTray
      open={open}
      contentKey={approval?.id ?? null}
      onHeightChange={onHeightChange}
      onClosed={() => setShown([])}
    >
      {approval ? <ApprovalCard chatId={chatId} approval={approval} others={others.length} /> : null}
    </ComposerTray>
  );
};
