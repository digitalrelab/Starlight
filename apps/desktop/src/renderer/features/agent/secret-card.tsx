import type { SecretCommand } from "@starlight/client";
import { Button, Input, ScrollArea } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatNumber } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { CommandDetails } from "./command-details.tsx";

interface Props {
  readonly chatId: string;
  readonly id: string;
  readonly action: SecretCommand;
  readonly others: number;
}

export const SecretCard = ({
  chatId,
  id,
  action: { command, directory, reason, secrets },
  others,
}: Props) => {
  const { mutations } = useStarlight();
  const provide = useMutation({
    ...mutations.provideSecrets(chatId),
    meta: { failure: "Couldn’t run the command" },
  });
  const answer = useMutation({
    ...mutations.answerApproval(chatId),
    meta: { failure: "Couldn’t send your answer" },
  });
  const [values, setValues] = useState(() => secrets.map(() => ""));
  const [multiline, setMultiline] = useState<number | null>(null);
  const disabled = provide.isPending || answer.isPending;
  const ready = !disabled && values.every((value) => value !== "");

  return (
    <form
      aria-label="Needs your secrets"
      className="flex max-h-[min(32rem,50dvh)] flex-col gap-3 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) provide.mutate({ id, secrets: values });
      }}
    >
      <div className="flex shrink-0 items-baseline gap-2">
        <span className="font-medium">Run this command with your secrets?</span>
        {others > 0 ? <span className="text-sm text-subtle">{formatNumber(others)} more waiting</span> : null}
      </div>
      <ScrollArea className="-mx-1" contentClassName="flex flex-col gap-3 px-1 pb-1 select-text">
        <p className="break-words">{reveal(reason)}</p>
        <div className="flex flex-col gap-1">
          <CommandDetails command={command} directory={directory} />
        </div>
        {secrets.map(({ name, label }, index) => (
          <label key={name} className="flex flex-col gap-1">
            <span className="text-sm break-words">
              {reveal(label)} <span className="font-mono break-all text-subtle">{name}</span>
            </span>
            <Input
              type="password"
              autoComplete="off"
              disabled={disabled}
              value={values[index]}
              onValueChange={(value) => {
                setValues(values.with(index, value));
                setMultiline(null);
              }}
              onPaste={(event) => {
                if (!/[\r\n]/.test(event.clipboardData.getData("text").trim())) return;
                event.preventDefault();
                setMultiline(index);
              }}
            />
            {multiline === index ? (
              <span className="text-sm text-danger">Secrets can’t have more than one line.</span>
            ) : null}
          </label>
        ))}
        <p className="text-sm text-subtle">
          Starlight won’t save these or give them to the agent, but this command and anything it runs can use
          or share them.
        </p>
      </ScrollArea>
      <div className="flex shrink-0 justify-end gap-1">
        <Button
          disabled={disabled}
          onClick={({ detail }) => {
            if (detail <= 1) answer.mutate({ id, answer: "deny" });
          }}
        >
          Don’t run
        </Button>
        <Button type="submit" intent="secondary" disabled={!ready}>
          Run
        </Button>
      </div>
    </form>
  );
};
