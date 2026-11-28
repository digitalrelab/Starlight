import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { KnownRepository } from "@starlight/client";
import { Icon, Item, Popover, PopoverContent, Switch } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Location } from "#renderer/features/files/location.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { TurnOnGit } from "./turn-on-git.tsx";

export const RepositoryRow = ({ repository }: { readonly repository: KnownRepository }) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation(mutations.setRepositoryTrusted());
  const [asking, setAsking] = useState(false);
  const control = useRef<HTMLElement>(null);
  const close = () => setAsking(false);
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
        ref={control}
        aria-label={`Git for ${name}`}
        checked={trusted}
        disabled={isPending}
        onCheckedChange={(checked) => (checked ? setAsking(true) : mutate({ repository, trusted: false }))}
      />
      <Popover open={asking} onOpenChange={setAsking}>
        <PopoverContent
          anchor={control}
          align="end"
          aria-label={`Turn on Git for ${name}`}
          className="w-80 gap-3"
        >
          <TurnOnGit repository={repository} onCancel={close} onTurnedOn={close} />
        </PopoverContent>
      </Popover>
    </Item.Root>
  );
};
