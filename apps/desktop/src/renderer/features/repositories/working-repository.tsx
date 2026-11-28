import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatRepository, entryName, type TrustedRepository } from "@starlight/client";
import { Button, Icon, Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import { useState } from "react";
import { headLabel } from "./head-label.ts";
import { TurnOnGit } from "./turn-on-git.tsx";
import { useRepository } from "./use-repository.ts";

const TurnOnButton = ({ repository }: { readonly repository: TrustedRepository }) => {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const label = `Turn on Git for ${repository.name}`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button intent="secondary" aria-label={label} className="shrink-0">
            Turn on
          </Button>
        }
      />
      <PopoverContent align="end" aria-label={label} className="w-80 gap-3">
        <TurnOnGit repository={repository} onCancel={close} onTurnedOn={close} />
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
  const off = found?.status._tag === "Untrusted";

  const detail = () => {
    if (repository === undefined) return null;
    if (!found) return "Can’t find this repository";
    return off ? "Git is off" : headLabel(found);
  };

  return (
    <div className="flex items-center gap-2">
      <Icon icon={FolderGit2Icon} className="mt-0.5 self-start text-subtle" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{found?.name ?? entryName(folder)}</span>
        <span className="min-h-5 truncate text-sm text-subtle">{detail()}</span>
      </div>
      {found && off ? <TurnOnButton repository={found} /> : null}
    </div>
  );
};
