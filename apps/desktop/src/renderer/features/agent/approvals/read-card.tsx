import { ViewIcon } from "@hugeicons-pro/core-stroke-rounded";
import { AllowButtons } from "./allow-buttons.tsx";
import type { CardProps } from "./card-props.ts";
import { FileList } from "./file-list.tsx";
import { TrayCard } from "./tray-card.tsx";
import { useAnswerApproval } from "./use-answer-approval.ts";

export const ReadCard = ({ chatId, id, action, others }: CardProps<"Read">) => {
  const { answerOnClick, isPending } = useAnswerApproval(chatId, id);
  return (
    <TrayCard.Root label="Needs your OK">
      <TrayCard.Top>
        <TrayCard.Header
          icon={ViewIcon}
          tile="bg-(--text-color-accent-cyan)/12 text-accent-cyan"
          title="Read this file?"
          description="It’s outside the project."
          others={others}
        />
        <TrayCard.Body>
          <FileList files={[action.file]} />
        </TrayCard.Body>
      </TrayCard.Top>
      <TrayCard.Footer>
        <AllowButtons disabled={isPending} answerOnClick={answerOnClick} />
      </TrayCard.Footer>
    </TrayCard.Root>
  );
};
