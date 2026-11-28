import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { KnownRepository } from "@starlight/client";
import { Icon, Item, Switch } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { Location } from "#renderer/features/files/location.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const RepositoryRow = ({ repository }: { readonly repository: KnownRepository }) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation(mutations.setRepositoryTrusted());
  const { name, root, trusted } = repository;
  return (
    <Item.Root>
      <Item.Main>
        <Item.Media>
          <Icon icon={FolderGit2Icon} size={20} />
        </Item.Media>
        <Item.Content>
          <Item.Title>{name}</Item.Title>
          <Location path={root.id} />
        </Item.Content>
      </Item.Main>
      <Switch
        aria-label={`Git for ${name}`}
        checked={trusted}
        disabled={isPending}
        onCheckedChange={(checked) => mutate({ repository, trusted: checked })}
      />
    </Item.Root>
  );
};
