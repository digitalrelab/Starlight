import { FolderGit2Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatRepository, entryKey, entryName, type RepositoryOption } from "@starlight/client";
import { Button, Icon, Popover, PopoverContent, PopoverTrigger, ScrollArea } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly projectId: string;
  readonly value: ReadonlyArray<ChatRepository>;
  readonly onChange: (repositories: ReadonlyArray<ChatRepository>) => void;
}

type Choice = ChatRepository & Pick<RepositoryOption, "name">;

const keyOf = ({ id, folder }: ChatRepository) => `${id} ${entryKey(folder)}`;

const isSame = (a: ChatRepository, b: ChatRepository) => keyOf(a) === keyOf(b);

export const RepositoryPicker = ({ projectId, value, onChange }: Props) => {
  const { queries } = useStarlight();
  const { data: options = [] } = useQuery(queries.repositoryOptions(projectId));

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

  const toggle = (choice: Choice) => {
    const { id, folder } = choice;
    onChange(
      chosen.includes(choice)
        ? value.filter((repository) => !isSame(repository, choice))
        : [...value.filter((repository) => repository.id !== id), { id, folder }],
    );
  };

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button type="button" className="min-w-0 text-subtle">
            <Icon icon={FolderGit2Icon} />
            <span className="truncate">{label}</span>
          </Button>
        }
      />
      <PopoverContent side="top" align="start" aria-label="Repositories" className="w-64 p-1.5">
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
              {chosen.includes(choice) ? <Icon icon={Tick02Icon} className="ml-auto text-subtle" /> : null}
            </button>
          ))}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};
