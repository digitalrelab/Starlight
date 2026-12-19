import type { Approval } from "@starlight/client";
import { CommandCard } from "./command-card.tsx";
import { EditCard } from "./edit-card.tsx";
import { McpToolCard } from "./mcp-tool-card.tsx";
import { ReadCard } from "./read-card.tsx";
import { SecretCard } from "./secret-card.tsx";

interface Props {
  readonly chatId: string;
  readonly approval: Approval;
  readonly others: number;
}

export const ApprovalCard = ({ chatId, approval, others }: Props) => {
  const { id, action, automatic, rememberedSecrets, step } = approval;
  const props = { chatId, id, request: { requesterId: step?.startedBy, others } };
  switch (action._tag) {
    case "Command":
    case "SecretCommand":
      return action._tag === "SecretCommand" && approval.needsSecretApproval ? (
        <SecretCard {...props} action={action} remembered={rememberedSecrets} />
      ) : (
        <CommandCard {...props} action={action} />
      );
    case "Read":
      return <ReadCard {...props} action={action} />;
    case "Edit":
      return <EditCard {...props} action={action} automatic={automatic} />;
    case "McpToolCall":
      return <McpToolCard {...props} action={action} />;
  }
};
