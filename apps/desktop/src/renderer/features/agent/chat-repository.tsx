import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type Chat, copyIdOf, type ProjectRepository, type Repository } from "@starlight/client";
import { cn, Icon, rowStyle, Tooltip } from "@starlight/ui";
import { ReviewButton } from "#renderer/features/repositories/review-button.tsx";
import { useRepository } from "#renderer/features/repositories/use-repository.ts";
import { PLACES } from "#renderer/features/worktrees/places.ts";
import { ShowCopyButton } from "#renderer/features/worktrees/show-copy-controls.tsx";
import { ChangesRow } from "./changes/changes-row.tsx";
import { ChatBranches } from "./chat-branches.tsx";
import { useChatHead } from "./use-chat-head.ts";

const problemOf = ({ status }: Repository) => {
  switch (status._tag) {
    case "Blocked":
      return "Needs your OK";
    case "Failed":
      return status.message;
    default:
      return null;
  }
};

interface Props {
  readonly chat: Chat;
  readonly workingProjectId: string;
  readonly repository: ProjectRepository;
}

export const ChatRepository = ({ chat, workingProjectId, repository }: Props) => {
  const { id, name, folder } = repository;
  const current = useRepository(workingProjectId, folder);
  const found = current?.id === id ? current : null;
  const loading = current === undefined;
  const missing = loading ? null : "Can’t find this repository";
  const problem = found ? problemOf(found) : missing;
  const copyId = copyIdOf(chat);
  const detail = problem ?? (copyId === null ? null : PLACES.copy.label);
  const head = useChatHead(chat.id) ?? found?.head;

  return (
    <>
      <div className={cn(rowStyle(detail !== null), "py-1.5")}>
        <Icon icon={FolderGit2Icon} className="mt-0.5 self-start text-subtle" />
        <Tooltip label={[name, detail].filter(Boolean).join("\n")} onlyWhenCutOff side="left">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{name}</span>
            {detail !== null ? <span className="truncate text-sm text-subtle">{detail}</span> : null}
          </div>
        </Tooltip>
        <ReviewButton
          repository={repository}
          settings={found?.status._tag === "Blocked" ? found.status.settings : null}
        />
        {copyId === null ? null : <ShowCopyButton copyId={copyId} />}
      </div>
      {head ? <ChatBranches chat={chat} head={head} /> : null}
      {found?.status._tag === "Checked" ? (
        <ChangesRow workingProjectId={workingProjectId} directory={folder} />
      ) : null}
      {!head && loading ? <div className={rowStyle()} /> : null}
    </>
  );
};
