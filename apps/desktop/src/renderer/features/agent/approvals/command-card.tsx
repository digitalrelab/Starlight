import { CommandLineIcon, TickDouble02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu } from "@starlight/ui";
import { revealLines } from "#renderer/lib/hidden-characters.ts";
import { AllowButtons } from "./allow-buttons.tsx";
import type { CardProps } from "./card-props.ts";
import { CommandBlock } from "./command-block.tsx";
import { TrayCard } from "./tray-card.tsx";
import { useAnswerApproval } from "./use-answer-approval.ts";

export const CommandCard = ({ chatId, id, action, others }: CardProps<"Command">) => {
  const { answer, answerOnClick, isPending } = useAnswerApproval(chatId, id);
  return (
    <TrayCard.Root label="Needs your OK">
      <TrayCard.Top>
        <TrayCard.Header
          icon={CommandLineIcon}
          tile="bg-neutral text-default"
          title="Run this command?"
          others={others}
        />
        <TrayCard.Body>
          <CommandBlock directory={action.directory}>{revealLines(action.command)}</CommandBlock>
        </TrayCard.Body>
      </TrayCard.Top>
      <TrayCard.Footer>
        <AllowButtons disabled={isPending} answerOnClick={answerOnClick}>
          <Menu.Item icon={TickDouble02Icon} onClick={() => answer("allowRepeats")}>
            Don’t ask again for this command
          </Menu.Item>
        </AllowButtons>
      </TrayCard.Footer>
    </TrayCard.Root>
  );
};
