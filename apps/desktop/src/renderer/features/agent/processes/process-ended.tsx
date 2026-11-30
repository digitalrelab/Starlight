import type { MessagePart } from "@starlight/client";
import { Button, cn } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { OutputPopover } from "./output-popover.tsx";

export type ProcessEndedPart = Extract<MessagePart, { readonly _tag: "ProcessEnded" }>;

const textOf = ({ kind, ending }: ProcessEndedPart, name: string) => {
  switch (ending._tag) {
    case "Stopped":
      return `You stopped ${name}`;
    case "Finished":
      return `${name} ${kind === "server" ? "stopped" : "finished"}`;
    case "Failed":
      return `${name} ${kind === "server" ? "crashed" : "failed"}`;
    case "Interrupted":
      return `${name} stopped when Starlight closed`;
  }
};

interface Props {
  readonly chatId: string;
  readonly part: ProcessEndedPart;
}

export const ProcessEnded = ({ chatId, part }: Props) => {
  const { id, ending } = part;
  const name = reveal(part.name);
  return (
    <div className="flex min-h-control-sm items-center gap-1 text-sm text-subtle">
      <span className={cn("truncate", ending._tag === "Failed" && "text-danger")}>{textOf(part, name)}</span>
      {ending._tag === "Interrupted" ? null : (
        <OutputPopover
          chatId={chatId}
          id={id}
          name={name}
          trigger={<Button className="h-control-sm px-2 text-sm text-subtle">Output</Button>}
        />
      )}
    </div>
  );
};
