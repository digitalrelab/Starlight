import { DoubleCheckIcon } from "@starlight/icons";
import { cn, Menu } from "@starlight/ui";
import { well } from "#renderer/features/agent/well.ts";
import { MCP_SERVER_LOOKS } from "#renderer/features/mcp/mcp-server-looks.ts";
import { AllowButtons } from "./allow-buttons.tsx";
import type { CardProps } from "./card-props.ts";
import { TrayCard } from "./tray-card.tsx";
import { useAnswerApproval } from "./use-answer-approval.ts";

export const McpToolCard = ({ chatId, id, action, request }: CardProps<"McpToolCall">) => {
  const { answer, answerOnClick, isPending } = useAnswerApproval(chatId, id);
  const { icon, tile, name } = MCP_SERVER_LOOKS[action.server];
  return (
    <TrayCard.Root
      actions={
        <AllowButtons disabled={isPending} answerOnClick={answerOnClick}>
          <Menu.Item icon={DoubleCheckIcon} onClick={() => answer("allowRepeats")}>
            Don’t ask again for this tool
          </Menu.Item>
        </AllowButtons>
      }
    >
      <TrayCard.Header
        icon={icon}
        tile={tile}
        title={`Use ${name}’s ${action.tool}?`}
        description={`It can use your ${name} account and credits.`}
        {...request}
      />
      <TrayCard.Body>
        <pre
          className={cn(
            well,
            "max-h-60 overflow-auto px-3 py-2.5 font-mono text-base wrap-anywhere whitespace-pre-wrap select-text",
          )}
        >
          {action.input}
        </pre>
      </TrayCard.Body>
    </TrayCard.Root>
  );
};
