import { StopIcon } from "@hugeicons-pro/core-solid-rounded";
import { Cancel01Icon, CommandLineIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import { IconButton } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { OutputPopover } from "./output-popover.tsx";

interface Props {
  readonly chatId: string;
  readonly process: AgentProcess;
}

export const ProcessActions = ({ chatId, process }: Props) => {
  const { id, status } = process;
  const name = reveal(process.name);
  const { mutations } = useStarlight();
  const stop = useMutation({
    ...mutations.stopProcess(chatId),
    meta: { failure: `Couldn’t stop ${name}` },
  });
  const dismiss = useMutation({
    ...mutations.dismissProcess(chatId),
    meta: { failure: `Couldn’t dismiss ${name}` },
  });

  return (
    <div className="flex shrink-0 items-center gap-1">
      <OutputPopover
        chatId={chatId}
        id={id}
        name={name}
        trigger={<IconButton size="sm" icon={CommandLineIcon} label={`Show ${name}’s output`} />}
      />
      {status._tag === "Failed" ? (
        <IconButton
          size="sm"
          icon={Cancel01Icon}
          label={`Dismiss ${name}`}
          disabled={dismiss.isPending}
          onClick={() => dismiss.mutate(id)}
        />
      ) : (
        <IconButton
          size="sm"
          icon={StopIcon}
          label={`Stop ${name}`}
          disabled={stop.isPending || status._tag === "Stopping"}
          onClick={() => stop.mutate(id)}
        />
      )}
    </div>
  );
};
