import { FolderGit2Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatRepository, entryKey, entryName, type RepositoryOption } from "@starlight/client";
import { Button, Icon, Popover, PopoverContent, PopoverTrigger, ScrollArea } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { TurnOnGit } from "./turn-on-git.tsx";

interface Props {
  readonly projectId: string;
  readonly value: ReadonlyArray<ChatRepository>;
  readonly onChange: (repositories: ReadonlyArray<ChatRepository>) => void;
}

type Choice = RepositoryOption | (ChatRepository & { readonly name: string; readonly trusted?: undefined });

const keyOf = ({ id, folder }: ChatRepository) => `${id} ${entryKey(folder)}`;

const isSame = (a: ChatRepository, b: ChatRepository) => keyOf(a) === keyOf(b);

export const RepositoryPicker = ({ projectId, value, onChange }: Props) => {
  const { queries } = useStarlight();
  const { data: options = [] } = useQuery(queries.repositoryOptions(projectId));
  const [asking, setAsking] = useState<RepositoryOption | null>(null);

  const choices: ReadonlyArray<Choice> = [
    ...options,
    ...value
      .filter((chosen) => !options.some((option) => isSame(option, chosen)))
      .map((chosen) => ({ ...chosen, name: entryName(chosen.folder) })),
  ];
  if (choices.length === 0) return null;

  const chosen = choices.filter((choice) => value.some((repository) => isSame(repository, choice)));
  const [first] = chosen;
  const label =
    first === undefined
      ? "No repository"
      : chosen.length === 1
        ? first.name
        : `${chosen.length} repositories`;

  const add = ({ id, folder }: ChatRepository) =>
    onChange([...value.filter((repository) => repository.id !== id), { id, folder }]);

  const toggle = (choice: Choice) => {
    if (chosen.includes(choice)) onChange(value.filter((repository) => !isSame(repository, choice)));
    else if (choice.trusted === false) setAsking(choice);
    else add(choice);
  };

  return (
    <Popover
      onOpenChangeComplete={(opened) => {
        if (!opened) setAsking(null);
      }}
    >
      <PopoverTrigger
        render={
          <Button type="button" className="min-w-0 text-subtle">
            <Icon icon={FolderGit2Icon} />
            <span className="truncate">{label}</span>
          </Button>
        }
      />
      <PopoverContent
        side="top"
        align="start"
        aria-label="Repositories"
        className={asking ? "w-80 gap-3" : "w-64 p-1.5"}
      >
        {asking ? (
          <TurnOnGit
            repository={asking}
            onCancel={() => setAsking(null)}
            onTurnedOn={() => {
              add(asking);
              setAsking(null);
            }}
          />
        ) : (
          <ScrollArea>
            {choices.map((choice) => (
              <button
                key={keyOf(choice)}
                type="button"
                role="checkbox"
                aria-checked={chosen.includes(choice)}
                onClick={() => toggle(choice)}
                className="flex min-h-8 w-full items-center gap-2 rounded-md px-2 text-left focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered"
              >
                <Icon icon={FolderGit2Icon} className="text-subtle" />
                <span title={choice.folder.id} className="min-w-0 truncate">
                  {choice.name}
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-2 text-sm text-subtlest">
                  {choice.trusted === false ? "Git is off" : null}
                  {chosen.includes(choice) ? <Icon icon={Tick02Icon} className="text-subtle" /> : null}
                </span>
              </button>
            ))}
          </ScrollArea>
        )}
      </PopoverContent>
    </Popover>
  );
};
