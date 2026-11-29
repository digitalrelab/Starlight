import { Key01Icon, SquareLock02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Icon } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { reveal, revealLines } from "#renderer/lib/hidden-characters.ts";
import type { CardProps } from "./card-props.ts";
import { CommandBlock } from "./command-block.tsx";
import { DetailsToggle } from "./details-toggle.tsx";
import { SecretField } from "./secret-field.tsx";
import { TrayCard } from "./tray-card.tsx";
import { useAnswerApproval } from "./use-answer-approval.ts";

const highlight = (command: string, names: ReadonlyArray<string>) =>
  revealLines(command)
    .split(new RegExp(`(\\$?\\b(?:${names.join("|")})\\b)`))
    .map((part, index) =>
      index % 2 === 0 ? (
        part
      ) : (
        <span key={index} className="text-accent-yellow">
          {part}
        </span>
      ),
    );

export const SecretCard = ({ chatId, id, action, others }: CardProps<"SecretCommand">) => {
  const { command, directory, reason, secrets } = action;
  const { mutations } = useStarlight();
  const provide = useMutation({
    ...mutations.provideSecrets(chatId),
    meta: { failure: "Couldn’t run the command" },
  });
  const { answerOnClick, isPending } = useAnswerApproval(chatId, id);
  const [values, setValues] = useState(() => secrets.map(() => ""));
  const [showsCommand, setShowsCommand] = useState(false);
  const disabled = provide.isPending || isPending;
  const ready = !disabled && !values.includes("");
  const single = secrets.length === 1;

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) provide.mutate({ id, secrets: values });
      }}
    >
      <TrayCard.Root label="Needs your secrets">
        <TrayCard.Top>
          <TrayCard.Header
            icon={Key01Icon}
            tile="bg-(--text-color-accent-yellow)/12 text-accent-yellow"
            title={`The agent is asking for ${single ? "a secret" : formatCount(secrets.length, "secret")}`}
            description={`“${reveal(reason)}”`}
            others={others}
          />
          <TrayCard.Body>
            {secrets.map(({ name, label }, index) => (
              <SecretField
                key={name}
                label={reveal(label)}
                heading={
                  single ? null : (
                    <span className="flex items-baseline justify-between gap-4 wrap-anywhere text-subtle">
                      {reveal(label)}
                      {showsCommand ? <span className="font-mono text-accent-yellow">{name}</span> : null}
                    </span>
                  )
                }
                value={values[index] ?? ""}
                disabled={disabled}
                onChange={(value) => setValues((current) => current.with(index, value))}
              />
            ))}
            <p className="flex gap-1.5 text-subtle">
              <span className="flex h-lh shrink-0 items-center">
                <Icon icon={SquareLock02Icon} size={14} />
              </span>
              Starlight keeps what you enter out of the chat and never saves it.
            </p>
            {showsCommand ? (
              <CommandBlock directory={directory}>
                {highlight(
                  command,
                  secrets.map(({ name }) => name),
                )}
              </CommandBlock>
            ) : null}
          </TrayCard.Body>
        </TrayCard.Top>
        <TrayCard.Footer
          aside={<DetailsToggle noun="command" shown={showsCommand} onChange={setShowsCommand} />}
        >
          <Button disabled={disabled} onClick={answerOnClick("deny")}>
            Decline
          </Button>
          <Button type="submit" intent="secondary" disabled={!ready}>
            Run command
          </Button>
        </TrayCard.Footer>
      </TrayCard.Root>
    </form>
  );
};
