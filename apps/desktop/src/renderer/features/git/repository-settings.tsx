import type { RepositorySettings } from "@starlight/client";
import { Button, Item, Tooltip } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";

const RepositoryRow = ({ repositoryId, name, folder, settings, allowed }: RepositorySettings) => {
  const { mutations } = useStarlight();
  const allow = useMutation({
    ...mutations.allowGitSettings(),
    meta: { failure: "Couldn’t allow the settings" },
  });
  const revoke = useMutation({
    ...mutations.revokeGitSettings(),
    meta: { failure: "Couldn’t stop allowing the settings" },
  });
  const label = allowed ? "Stop allowing" : "Allow";
  const shownFolder = reveal(folder);

  return (
    <Item.Root>
      <Item.Content>
        <Tooltip label={shownFolder}>
          <Item.Title aria-description={shownFolder} className="self-start break-all">
            {reveal(name)}
          </Item.Title>
        </Tooltip>
        <dl className="flex flex-col gap-2 font-mono text-sm break-all whitespace-pre-wrap text-subtle select-text">
          {settings.map(({ key, value }) => (
            <div key={`${key}=${value}`}>
              <dt>{reveal(key)}</dt>
              <dd>{reveal(value)}</dd>
            </div>
          ))}
        </dl>
      </Item.Content>
      <Button
        intent="secondary"
        aria-label={`${label} ${reveal(name)}’s settings`}
        disabled={allow.isPending || revoke.isPending}
        onClick={() => (allowed ? revoke.mutate(repositoryId) : allow.mutate({ repositoryId, settings }))}
        className="shrink-0"
      >
        {label}
      </Button>
    </Item.Root>
  );
};

interface Props {
  readonly repositories: ReadonlyArray<RepositorySettings>;
}

export const RepositorySettingsGroup = ({ repositories }: Props) =>
  repositories.length === 0 ? null : (
    <Item.Group title="Repository settings">
      <p className="px-4 text-sm text-subtle">
        Git might run programs with these settings. Only allow ones you recognize.
      </p>
      <Item.List>
        {repositories.map((repository) => (
          <RepositoryRow key={`${repository.allowed}:${repository.repositoryId}`} {...repository} />
        ))}
      </Item.List>
    </Item.Group>
  );
