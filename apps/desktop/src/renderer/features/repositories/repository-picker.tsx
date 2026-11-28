import { FolderGit2Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatRepository, entryKey, type RepositoryOption } from "@starlight/client";
import { Button, Icon, Popover, PopoverContent, PopoverTrigger, ScrollArea } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { folderName } from "./folder-name.ts";
import { TrustNotice } from "./trust-notice.tsx";

interface Props {
  readonly projectId: string;
  readonly value: ReadonlyArray<ChatRepository>;
  readonly onChange: (repositories: ReadonlyArray<ChatRepository>) => void;
}

type Choice = ChatRepository & Pick<RepositoryOption, "name"> & { readonly option?: RepositoryOption };

const isSame = (a: ChatRepository, b: ChatRepository) =>
  a.id === b.id && entryKey(a.folder) === entryKey(b.folder);

export const RepositoryPicker = ({ projectId, value, onChange }: Props) => {
  const { queries, mutations } = useStarlight();
  const { data: options = [] } = useQuery(queries.repositoryOptions(projectId));
  const trust = useMutation(mutations.trustRepository());
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<RepositoryOption | null>(null);

  const choices: ReadonlyArray<Choice> = [
    ...options.map((option) => ({ id: option.id, folder: option.folder, name: option.name, option })),
    ...value
      .filter((chosen) => !options.some((option) => isSame(option, chosen)))
      .map((chosen) => ({ ...chosen, name: folderName(chosen.folder) })),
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
    else if (choice.option?.trusted === false) setAsking(choice.option);
    else add(choice);
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(opened) => {
        if (!opened) setAsking(null);
      }}
    >
      <PopoverTrigger
        render={
          <Button type="button" className="mr-auto min-w-0 text-subtle">
            <Icon icon={FolderGit2Icon} />
            <span className="truncate">{label}</span>
          </Button>
        }
      />
      <PopoverContent side="top" align="start" aria-label="Repositories" className="w-80 gap-3">
        {asking ? (
          <>
            <span className="truncate font-medium">{asking.name}</span>
            <TrustNotice purpose="let the agent read its Git" />
            <div className="flex justify-end gap-1">
              <Button onClick={() => setAsking(null)}>Cancel</Button>
              <Button
                intent="secondary"
                disabled={trust.isPending}
                onClick={() => {
                  const { id, name, root } = asking;
                  trust.mutate(
                    { id, name, root },
                    {
                      onSuccess: () => {
                        add(asking);
                        setAsking(null);
                      },
                    },
                  );
                }}
              >
                Trust
              </Button>
            </div>
          </>
        ) : (
          <>
            <span className="text-sm text-subtle">Let the agent read Git in</span>
            <ScrollArea className="-mx-2">
              {choices.map((choice) => (
                <button
                  key={`${choice.id} ${entryKey(choice.folder)}`}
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
                  {choice.option?.trusted === false ? (
                    <span className="ml-auto shrink-0 text-sm text-subtlest">Not trusted</span>
                  ) : null}
                  {chosen.includes(choice) ? (
                    <Icon icon={Tick02Icon} className="ml-auto text-subtle" />
                  ) : null}
                </button>
              ))}
            </ScrollArea>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
};
