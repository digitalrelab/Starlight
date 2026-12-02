import { KeyIcon, LockIcon } from "@starlight/icons";
import { Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { SmoothHeight } from "#renderer/lib/smooth-height.tsx";
import type { CardProps } from "./card-props.ts";
import { CommandBlock } from "./command-block.tsx";
import { DetailsToggle } from "./details-toggle.tsx";
import { IconText } from "./icon-text.tsx";
import { RememberedField } from "./remembered-field.tsx";
import { SecretField } from "./secret-field.tsx";
import { TrayCard } from "./tray-card.tsx";
import { useAnswerApproval } from "./use-answer-approval.ts";

interface Props extends CardProps<"SecretCommand"> {
  readonly remembered: ReadonlyArray<string>;
}

export const SecretCard = ({ chatId, id, action, remembered, request }: Props) => {
  const { command, directory, reason, secrets } = action;
  const { mutations } = useStarlight();
  const provide = useMutation({
    ...mutations.provideSecrets(chatId),
    meta: { failure: "Couldn’t run the command" },
  });
  const { answerOnClick, isPending } = useAnswerApproval(chatId, id);
  const [values, setValues] = useState(() => secrets.map(() => ""));
  const [changing, setChanging] = useState<ReadonlySet<string>>(() => new Set());
  const [showsCommand, setShowsCommand] = useState(false);
  const reuses = ({ name }: (typeof secrets)[number]) => remembered.includes(name) && !changing.has(name);
  const provided = secrets.map((secret, index) => (reuses(secret) ? null : (values[index] ?? "")));
  const disabled = provide.isPending || isPending;
  const ready = !disabled && !provided.includes("");
  const single = secrets.length === 1;
  const asked = single ? "a secret" : formatCount(secrets.length, "secret");

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) provide.mutate({ id, secrets: provided });
      }}
    >
      <TrayCard.Root
        aside={<DetailsToggle noun="command" shown={showsCommand} onChange={setShowsCommand} />}
        actions={
          <>
            <Button disabled={disabled} onClick={answerOnClick("deny")}>
              Decline
            </Button>
            <Button type="submit" intent="secondary" disabled={!ready}>
              Run command
            </Button>
          </>
        }
      >
        <TrayCard.Header
          icon={KeyIcon}
          tile="bg-(--text-color-accent-yellow)/12 text-accent-yellow"
          title={
            secrets.every(reuses)
              ? `The agent wants to use ${asked} again`
              : `The agent is asking for ${asked}`
          }
          description={`“${reveal(reason)}”`}
          {...request}
        />
        <SmoothHeight trigger={showsCommand}>
          <TrayCard.Body>
            {secrets.map((secret, index) => {
              const { name, label } = secret;
              const variable = showsCommand ? name : null;
              return reuses(secret) ? (
                <RememberedField
                  key={name}
                  label={reveal(label)}
                  variable={variable}
                  disabled={disabled}
                  onChange={() => setChanging((current) => new Set(current).add(name))}
                />
              ) : (
                <SecretField
                  key={name}
                  label={reveal(label)}
                  showsLabel={!single}
                  variable={variable}
                  value={values[index] ?? ""}
                  disabled={disabled}
                  autoFocus={changing.has(name)}
                  onChange={(value) => setValues((current) => current.with(index, value))}
                />
              );
            })}
            <IconText icon={LockIcon}>
              Starlight keeps what you enter out of the chat, never saves it, and forgets it when you quit.
            </IconText>
            {showsCommand ? (
              <CommandBlock
                directory={directory}
                command={command}
                highlightedVariables={secrets.map(({ name }) => name)}
              />
            ) : null}
          </TrayCard.Body>
        </SmoothHeight>
      </TrayCard.Root>
    </form>
  );
};
