import { Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import { IconButton } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { STOP_GLYPH } from "#renderer/features/agent/stop-glyph.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";

interface Props {
  readonly chatId: string;
  readonly process: AgentProcess;
}

export const EndButton = ({ chatId, process: { id, name, status } }: Props) => {
  const { mutations } = useStarlight();
  const failed = status._tag === "Failed";
  const { mutate, isPending } = useMutation({
    ...(failed ? mutations.dismissProcess(chatId) : mutations.stopProcess(chatId)),
    meta: { failure: `Couldn’t ${failed ? "dismiss" : "stop"} ${reveal(name)}` },
  });
  return (
    <IconButton
      size="sm"
      icon={failed ? Cancel01Icon : STOP_GLYPH}
      label={`${failed ? "Dismiss" : "Stop"} ${reveal(name)}`}
      disabled={isPending || status._tag === "Stopping"}
      className="relative"
      onClick={() => mutate(id)}
    />
  );
};
