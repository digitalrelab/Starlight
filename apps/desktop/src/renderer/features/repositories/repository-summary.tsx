import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { GitSetting, ProjectRepository, Repository } from "@starlight/client";
import { Button, Icon, Popover, PopoverContent, PopoverTrigger, useLingeringPopup } from "@starlight/ui";
import { headLabel } from "./head-label.ts";
import { ReviewSettings } from "./review-settings.tsx";
import { useRepository } from "./use-repository.ts";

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

const detailOf = (repository: Repository) => {
  switch (repository.status._tag) {
    case "Blocked":
      return "Needs your OK";
    case "Failed":
      return repository.status.message;
    default:
      return headLabel(repository);
  }
};

interface Props {
  readonly projectId: string;
  readonly repository: ProjectRepository;
}

export const RepositorySummary = ({ projectId, repository }: Props) => {
  const { id, name, folder } = repository;
  const current = useRepository(projectId, folder);
  const found = current?.id === id ? current : null;
  const missing = current === undefined ? null : "Can’t find this repository";
  const detail = found ? detailOf(found) : missing;

  return (
    <div className="flex items-center gap-2">
      <Icon icon={FolderGit2Icon} className="mt-0.5 self-start text-subtle" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{name}</span>
        <span title={detail ?? undefined} className="min-h-5 truncate text-sm text-subtle">
          {detail}
        </span>
      </div>
      <ReviewButton
        repository={repository}
        settings={found?.status._tag === "Blocked" ? found.status.settings : null}
      />
    </div>
  );
};
