import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatRepository } from "@starlight/client";
import { Icon } from "@starlight/ui";
import { headLabel } from "./head-label.ts";
import { folderName } from "./folder-name.ts";
import { useRepository } from "./use-repository.ts";

interface Props {
  readonly projectId: string;
  readonly repository: ChatRepository;
}

export const WorkingRepository = ({ projectId, repository: { id, folder } }: Props) => {
  const repository = useRepository(projectId, folder);
  const found = repository?.id === id ? repository : null;

  const detail = () => {
    if (repository === undefined) return null;
    if (!found) return "Can’t find this repository";
    return found.status._tag === "Untrusted" ? "Not trusted" : headLabel(found);
  };

  return (
    <div className="flex gap-2 px-3 py-1.5">
      <Icon icon={FolderGit2Icon} className="mt-0.5 text-subtle" />
      <div className="flex min-w-0 flex-col">
        <span className="truncate">{found?.name ?? folderName(folder)}</span>
        <span className="min-h-5 truncate text-sm text-subtle">{detail()}</span>
      </div>
    </div>
  );
};
