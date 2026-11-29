import type { GitSetting, Repository } from "@starlight/client";
import { Button, ScrollArea } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const HIDDEN_CHARACTERS = /[[\p{C}\p{Z}\p{Default_Ignorable_Code_Point}\u2800]--[ ]]/gv;

const reveal = (text: string) =>
  text.replace(HIDDEN_CHARACTERS, (character) => `\\u{${character.codePointAt(0)?.toString(16)}}`);

interface Props {
  readonly repository: Pick<Repository, "id" | "name">;
  readonly settings: ReadonlyArray<GitSetting>;
  readonly onCancel?: () => void;
}

export const ReviewSettings = ({ repository: { id, name }, settings, onCancel }: Props) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation({
    ...mutations.allowGitSettings(),
    meta: { failure: "Couldn’t allow the settings" },
  });
  return (
    <>
      <span className="font-medium">Allow {name}’s settings?</span>
      <p className="text-sm text-subtle">
        They might run code on your computer. Only allow them if you know this repository.
      </p>
      <ScrollArea>
        <dl className="flex flex-col gap-2 select-text">
          {settings.map(({ key, value }) => (
            <div key={`${key}=${value}`}>
              <dt className="text-sm break-all text-subtle">{reveal(key)}</dt>
              <dd className="font-mono text-sm break-all whitespace-pre-wrap">{reveal(value)}</dd>
            </div>
          ))}
        </dl>
      </ScrollArea>
      <div className="flex shrink-0 justify-end gap-1">
        {onCancel ? <Button onClick={onCancel}>Cancel</Button> : null}
        <Button
          intent="secondary"
          disabled={isPending}
          onClick={() => mutate({ repositoryId: id, settings })}
        >
          Allow
        </Button>
      </div>
    </>
  );
};
