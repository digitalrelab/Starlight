import { Alert02Icon, GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { GitSetting, ProjectRepository } from "@starlight/client";
import { Button, Popover, PopoverContent, PopoverTrigger, useLingeringPopup } from "@starlight/ui";
import { headLabel } from "./head-label.ts";
import { RepositoryRow, StatusRow } from "./repository-row.tsx";
import { ReviewSettings } from "./review-settings.tsx";
import { useRepository } from "./use-repository.ts";

const CHECKING = { _tag: "Checking" } as const;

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

interface Props {
  readonly projectId: string;
  readonly repository: ProjectRepository;
  readonly onOpenChanges: () => void;
}

export const RepositorySummary = ({ projectId, repository, onOpenChanges }: Props) => {
  const current = useRepository(projectId, repository.folder);
  const found = current?.id === repository.id ? current : null;
  const head = found && headLabel(found);
  const limitedTo = found?.limitedTo ?? null;

  if (current !== undefined && !found) {
    return (
      <div className="px-1.5 pb-1.5">
        <RepositoryRow icon={Alert02Icon} text="Can’t find this repository" color="text-subtle" />
      </div>
    );
  }
  return (
    <div className="px-1.5 pb-1.5">
      {head ? <RepositoryRow icon={GitBranchIcon} text={head} /> : null}
      <div
        title={limitedTo === null ? undefined : `Only changes in ${limitedTo}`}
        className="flex items-center"
      >
        <div className="min-w-0 flex-1">
          <StatusRow status={found?.status ?? CHECKING} onOpenChanges={onOpenChanges} />
        </div>
        <ReviewButton
          repository={repository}
          settings={found?.status._tag === "Blocked" ? found.status.settings : null}
        />
      </div>
    </div>
  );
};
