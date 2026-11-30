import type { MessagePart } from "@starlight/client";
import { cn } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";

type Part = Extract<MessagePart, { readonly _tag: "ProcessEnded" }>;

const textOf = ({ name, ending }: Part) => {
  const shown = reveal(name);
  switch (ending._tag) {
    case "Stopped":
      return `You stopped ${shown}`;
    case "Finished":
      return `${shown} finished`;
    case "Failed":
      return `${shown} ended unexpectedly. ${ending.message}`;
    case "Interrupted":
      return `${shown} stopped because Starlight closed`;
  }
};

export const ProcessEnded = ({ part }: { readonly part: Part }) => (
  <p className={cn("text-sm", part.ending._tag === "Failed" ? "text-danger" : "text-subtle")}>
    {textOf(part)}
  </p>
);
