import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Chat, GitSetting, ProjectRepository, Repository } from "@starlight/client";
import {
  Button,
  cn,
  Icon,
  Popover,
  PopoverContent,
  PopoverTrigger,
  rowStyle,
  useLingeringPopup,
} from "@starlight/ui";
import { ReviewSettings } from "#renderer/features/repositories/review-settings.tsx";
import { useRepository } from "#renderer/features/repositories/use-repository.ts";
import { ChatBranch } from "./chat-branch.tsx";
import { useChatHead } from "./use-chat-head.ts";

interface ReviewButtonProps {
  readonly repository: ProjectRepository;
  readonly settings: ReadonlyArray<GitSetting> | null;
}

const ReviewButton = ({ repository, settings }: ReviewButtonProps) => {
  const { shown, popup } = useLingeringPopup(settings !== null);
  if (!shown) return null;

  const label = `Review ${repository.name}’s settings`;
  return (
    <Popover {...popup}>
      <PopoverTrigger
        render={
          <Button intent="secondary" aria-label={label} className="shrink-0">
            Review
          </Button>
        }
      />
      <PopoverContent align="end" aria-label={label} className="w-80 gap-3">
        {settings ? (
          <ReviewSettings
            repository={repository}
            settings={settings}
            onCancel={() => popup.onOpenChange(false)}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
};

const statusProblem = ({ status }: Repository) => {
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
  const missing = current === undefined ? null : "Can’t find this repository";
  const problem = found ? statusProblem(found) : missing;
  const head = useChatHead(chat.id) ?? found?.head;

  return (
    <>
      <div className={cn(rowStyle(problem !== null), "py-1.5")}>
        <span className="flex h-5 items-center self-start text-subtle">
          <Icon icon={FolderGit2Icon} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{name}</span>
          {problem !== null ? (
            <span title={problem} className="truncate text-sm text-subtle">
              {problem}
            </span>
          ) : null}
        </div>
        <ReviewButton
          repository={repository}
          settings={found?.status._tag === "Blocked" ? found.status.settings : null}
        />
      </div>
      {head ? <ChatBranch chat={chat} head={head} /> : null}
      {!head && current === undefined ? <div className={rowStyle()} /> : null}
    </>
  );
};
