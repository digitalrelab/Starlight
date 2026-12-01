import { DoubleCheckIcon, TerminalIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { AllowButtons } from "./allow-buttons.tsx";
import type { CardProps } from "./card-props.ts";
import { CommandBlock } from "./command-block.tsx";
import { TrayCard } from "./tray-card.tsx";
import { useAnswerApproval } from "./use-answer-approval.ts";

export const CommandCard = ({ chatId, id, action, request }: CardProps<"Command">) => {
  const { answer, answerOnClick, isPending } = useAnswerApproval(chatId, id);
  return (
    <TrayCard.Root
      actions={
        <AllowButtons disabled={isPending} answerOnClick={answerOnClick}>
          <Menu.Item icon={DoubleCheckIcon} onClick={() => answer("allowRepeats")}>
            Don’t ask again for this command
          </Menu.Item>
        </AllowButtons>
      }
    >
      <TrayCard.Header
        icon={TerminalIcon}
        tile="bg-neutral text-default"
        title="Run this command?"
        {...request}
      />
      <TrayCard.Body>
        <CommandBlock directory={action.directory} command={action.command} />
      </TrayCard.Body>
    </TrayCard.Root>
  );
};
