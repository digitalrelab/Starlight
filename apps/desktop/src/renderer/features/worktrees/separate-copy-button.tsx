import { GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Icon } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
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
      <Icon icon={GitBranchIcon} size={14} />
      Separate copy
    </Button>
  ) : null;
};
