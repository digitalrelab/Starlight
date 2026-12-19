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
  const props = { chatId, request: { requesterId: step?.startedBy, others } };
  switch (action._tag) {
    case "Command":
      return <CommandCard {...props} id={id} action={action} rememberedSecrets={rememberedSecrets} />;
    case "Read":
      return <ReadCard {...props} id={id} action={action} />;
    case "Edit":
      return <EditCard {...props} id={id} action={action} automatic={automatic} />;
    case "McpToolCall":
      return <McpToolCard {...props} id={id} action={action} />;
    case "SecretCommand":
      return <SecretCard {...props} id={id} action={action} remembered={rememberedSecrets} />;
  }
};
