import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatRepository, entryName, type GitSetting, type Repository } from "@starlight/client";
import { Button, Icon, Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import { useState } from "react";
import { headLabel } from "./head-label.ts";
import { ReviewSettings } from "./review-settings.tsx";
import { useRepository } from "./use-repository.ts";

interface ReviewButtonProps {
  readonly repository: Repository;
  readonly settings: ReadonlyArray<GitSetting>;
}

const ReviewButton = ({ repository, settings }: ReviewButtonProps) => {
  const [open, setOpen] = useState(false);
  const label = `Review ${repository.name}’s settings`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button intent="secondary" aria-label={label} className="shrink-0">
            Review
          </Button>
        }
      />
      <PopoverContent align="end" aria-label={label} className="w-80 gap-3">
        <ReviewSettings repository={repository} settings={settings} onCancel={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
};

interface Props {
  readonly projectId: string;
  readonly repository: ChatRepository;
}

export const WorkingRepository = ({ projectId, repository: { id, folder } }: Props) => {
  const repository = useRepository(projectId, folder);
  const found = repository?.id === id ? repository : null;
  const blocked = found?.status._tag === "Blocked" ? found.status : null;

  const detail = () => {
    if (repository === undefined) return null;
    if (!found) return "Can’t find this repository";
    return blocked ? "Needs your OK" : headLabel(found);
  };

  return (
    <div className="flex items-center gap-2">
      <Icon icon={FolderGit2Icon} className="mt-0.5 self-start text-subtle" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{found?.name ?? entryName(folder)}</span>
        <span className="min-h-5 truncate text-sm text-subtle">{detail()}</span>
      </div>
      {found && blocked ? <ReviewButton repository={found} settings={blocked.settings} /> : null}
    </div>
  );
};
