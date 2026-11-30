import { FolderOpenIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Icon } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { SEPARATE_COPY } from "./separate-copy.ts";
import { useShowCopy } from "./use-show-copy.ts";

export const SeparateCopyButton = ({ projectId }: { readonly projectId: string }) => {
  const { queries } = useStarlight();
  const show = useShowCopy();
  const { data: copy } = useQuery(queries.project(projectId));
  const folder = copy?.mounts[0]?.root;
  return folder ? (
    <Button
      title={`Show ${folder.id} in Finder`}
      className="h-control-sm shrink-0 text-sm text-subtle"
      onClick={() => show(folder)}
    >
      <Icon icon={FolderOpenIcon} size={14} />
      {SEPARATE_COPY.label}
    </Button>
  ) : null;
};
