import { DoubleCheckIcon, KeyIcon, LockIcon, TerminalIcon } from "@starlight/icons";
import { Button, Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { SmoothHeight } from "#renderer/lib/smooth-height.tsx";
import { ApprovalButton } from "./allow-buttons.tsx";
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
  const [replacing, setReplacing] = useState<ReadonlySet<string>>(() => new Set());
  const [showsCommand, setShowsCommand] = useState(false);
  const reuses = (name: string, index: number) =>
    remembered.includes(name) && !replacing.has(name) && !values[index];
  const provided = secrets.map(({ name }, index) => (reuses(name, index) ? null : (values[index] ?? "")));
  const disabled = provide.isPending || isPending;
  const ready = !disabled && !provided.includes("");
  const run = (allowRepeats: boolean) => {
    if (ready) provide.mutate({ id, secrets: provided, allowRepeats });
  };
  const fresh = secrets.filter(({ name }, index) => !reuses(name, index)).length;
  const noun = secrets.length === 1 ? "a secret" : formatCount(secrets.length, "secret");
  const title =
    fresh === 0
      ? `Use ${noun} again?`
      : fresh === secrets.length
        ? `The agent needs ${noun}`
        : `The agent needs ${formatCount(fresh, "new secret")}`;

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        run(false);
      }}
    >
      <TrayCard.Root
        aside={
          <DetailsToggle
            noun="command"
            icon={TerminalIcon}
            intent="ghost"
            shown={showsCommand}
            onChange={setShowsCommand}
          />
        }
        actions={
          <>
            <Button disabled={disabled} onClick={answerOnClick("deny")}>
              Decline
            </Button>
            <ApprovalButton type="submit" disabled={!ready}>
              <Menu.Item icon={DoubleCheckIcon} onClick={() => run(true)}>
                {secrets.length === 1
                  ? "Don’t ask again for this secret"
                  : "Don’t ask again for these secrets"}
              </Menu.Item>
            </ApprovalButton>
          </>
        }
      >
        <TrayCard.Header
          icon={KeyIcon}
          tile="bg-selected text-selected"
          title={title}
          description={`“${reveal(reason)}”`}
          {...request}
        />
        <SmoothHeight trigger={showsCommand}>
          <TrayCard.Body className="gap-4">
            {secrets.map(({ name, label, detail, placeholder }, index) => {
              const variable = showsCommand ? name : null;
              const shownDetail = detail ? reveal(detail) : null;
              return reuses(name, index) ? (
                <RememberedField
                  key={name}
                  label={reveal(label)}
                  detail={shownDetail}
                  variable={variable}
                  disabled={disabled}
                  onReplace={() => setReplacing((current) => new Set(current).add(name))}
                />
              ) : (
                <SecretField
                  key={name}
                  label={reveal(label)}
                  detail={shownDetail}
                  placeholder={placeholder ? reveal(placeholder) : null}
                  variable={variable}
                  value={values[index] ?? ""}
                  disabled={disabled}
                  autoFocus={replacing.has(name)}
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
