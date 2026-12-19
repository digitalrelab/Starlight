import { DoubleCheckIcon, TerminalIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { AllowButtons } from "./allow-buttons.tsx";
import type { CardProps } from "./card-props.ts";
import { CommandBlock } from "./command-block.tsx";
import { SecretRow } from "./secret-row.tsx";
import { TrayCard } from "./tray-card.tsx";
import { useAnswerApproval } from "./use-answer-approval.ts";

export const CommandCard = ({ chatId, id, action, request }: CardProps<"Command" | "SecretCommand">) => {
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
        {action._tag === "SecretCommand"
          ? action.secrets.map(({ name, label, detail }) => (
              <SecretRow key={name} label={label} detail={detail ?? null} variable={name} />
            ))
          : null}
        <CommandBlock action={action} />
      </TrayCard.Body>
    </TrayCard.Root>
  );
};
