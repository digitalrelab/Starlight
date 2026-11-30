import { PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu } from "@starlight/ui";
import { useState } from "react";
import { ACCESS_LABELS, useSetAccess } from "#renderer/features/agent/access.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { SmoothHeight } from "#renderer/lib/smooth-height.tsx";
import { AllowButtons } from "./allow-buttons.tsx";
import type { CardProps } from "./card-props.ts";
import { ChangesBlock } from "./changes-block.tsx";
import { DetailsToggle } from "./details-toggle.tsx";
import { FileList } from "./file-list.tsx";
import { TrayCard } from "./tray-card.tsx";
import { useAnswerApproval } from "./use-answer-approval.ts";

interface Props extends CardProps<"Edit"> {
  readonly automatic: boolean;
}

export const EditCard = ({ chatId, id, action: { files, changes }, automatic, others }: Props) => {
  const { answerOnClick, isPending } = useAnswerApproval(chatId, id);
  const setAccess = useSetAccess();
  const [showsChanges, setShowsChanges] = useState(false);
  return (
    <TrayCard.Root
      aside={
        changes === "" ? null : (
          <DetailsToggle noun="changes" shown={showsChanges} onChange={setShowsChanges} />
        )
      }
      actions={
        <AllowButtons disabled={isPending || setAccess.isPending} answerOnClick={answerOnClick}>
          {automatic ? (
            <Menu.Item icon={PencilEdit01Icon} onClick={() => setAccess.mutate("edit")}>
              {ACCESS_LABELS.edit} in all chats
            </Menu.Item>
          ) : null}
        </AllowButtons>
      }
    >
      <TrayCard.Header
        icon={PencilEdit01Icon}
        tile="bg-(--text-color-accent-blue)/12 text-accent-blue"
        title={files.length === 1 ? "Edit this file?" : `Edit these ${formatCount(files.length, "file")}?`}
        others={others}
      />
      <SmoothHeight trigger={showsChanges} className="min-h-0">
        <TrayCard.Body key={String(showsChanges)}>
          {showsChanges && files.length > 1 ? null : <FileList files={files} />}
          {showsChanges ? <ChangesBlock changes={changes} /> : null}
        </TrayCard.Body>
      </SmoothHeight>
    </TrayCard.Root>
  );
};
