import type { RepositoryHead } from "@starlight/client";
import { Icon, rowStyle, Tooltip } from "@starlight/ui";
import { headLook, headName } from "#renderer/features/repositories/head.ts";

export const BranchRow = ({ head }: { readonly head: RepositoryHead }) => {
  const { icon, label } = headLook(head);
  const name = headName(head);
  return (
    <Tooltip label={name} onlyWhenCutOff={name === label} side="left">
      <div aria-description={name} className={rowStyle()}>
        <Icon icon={icon} className="text-subtle" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
      </div>
    </Tooltip>
  );
};
