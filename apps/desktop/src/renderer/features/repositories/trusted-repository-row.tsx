import { RepositoryIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { TrustedRepository } from "@starlight/client";
import { Button, Icon, Item } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { Location } from "#renderer/features/files/location.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const TrustedRepositoryRow = ({
  repository: { id, name, root },
}: {
  readonly repository: TrustedRepository;
}) => {
  const { mutations } = useStarlight();
  const distrust = useMutation(mutations.distrustRepository());
  return (
    <Item.Root>
      <Item.Main>
        <Item.Media>
          <Icon icon={RepositoryIcon} size={20} />
        </Item.Media>
        <Item.Content>
          <Item.Title>{name}</Item.Title>
          <Location path={root.id} />
        </Item.Content>
      </Item.Main>
      <Button
        intent="secondary"
        aria-label={`Stop trusting ${name}`}
        disabled={distrust.isPending}
        onClick={() => distrust.mutate(id)}
      >
        Stop trusting
      </Button>
    </Item.Root>
  );
};
