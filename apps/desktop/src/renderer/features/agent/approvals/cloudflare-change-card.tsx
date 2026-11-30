import { CloudIcon } from "@hugeicons-pro/core-stroke-rounded";
import { reveal, revealLines } from "#renderer/lib/hidden-characters.ts";
import { AllowButtons } from "./allow-buttons.tsx";
import type { CardProps } from "./card-props.ts";
import { CommandBlock } from "./command-block.tsx";
import { TrayCard } from "./tray-card.tsx";
import { useAnswerApproval } from "./use-answer-approval.ts";

export const CloudflareChangeCard = ({ chatId, id, action, others }: CardProps<"CloudflareChange">) => {
  const { answerOnClick, isPending } = useAnswerApproval(chatId, id);
  return (
    <TrayCard.Root actions={<AllowButtons disabled={isPending} answerOnClick={answerOnClick} />}>
      <TrayCard.Header
        icon={CloudIcon}
        tile="bg-(--text-color-accent-orange)/12 text-accent-orange"
        title="Allow this Cloudflare command?"
        description={`“${reveal(action.reason)}”`}
        others={others}
      />
      <TrayCard.Body>
        <CommandBlock directory={action.directory}>{revealLines(action.command)}</CommandBlock>
      </TrayCard.Body>
    </TrayCard.Root>
  );
};
