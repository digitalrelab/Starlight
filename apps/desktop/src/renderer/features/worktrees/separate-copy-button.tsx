import { GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Icon } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const SeparateCopyButton = ({ projectId }: { readonly projectId: string }) => {
  const { queries, mutations } = useStarlight();
  const { data: copy } = useQuery(queries.project(projectId));
  const show = useMutation({
    ...mutations.showInFinder(),
    meta: { failure: "Couldn’t show the separate copy" },
  });
  const folder = copy?.mounts[0]?.root;
  return folder ? (
    <Button
      title={`Show ${folder.id} in Finder`}
      className="h-control-sm shrink-0 text-sm text-subtle"
      onClick={() => show.mutate(folder)}
    >
      <Icon icon={GitBranchIcon} size={14} />
      Separate copy
    </Button>
  ) : null;
};
