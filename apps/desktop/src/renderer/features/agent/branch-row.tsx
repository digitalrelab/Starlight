import type { RepositoryHead } from "@starlight/client";
import { Icon } from "@starlight/icons";
import { rowStyle, Tooltip } from "@starlight/ui";
import { headLook, headName } from "#renderer/features/repositories/head.ts";

export const BranchRow = ({ head }: { readonly head: RepositoryHead }) => {
  const { icon, label } = headLook(head);
  const name = headName(head);
  const shortened = label !== name;
  return (
    <Tooltip label={name} onlyWhenCutOff={!shortened} side="left">
      <div aria-description={shortened ? name : undefined} className={rowStyle()}>
        <Icon icon={icon} className="text-subtle" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
      </div>
    </Tooltip>
  );
};
