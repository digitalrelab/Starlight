import { Alert02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess, ChatMessage } from "@starlight/client";
import { Icon } from "@starlight/ui";
import { stoppingNames } from "./processes/stopping-notice.ts";

interface Props {
  readonly message: ChatMessage;
  readonly processes: ReadonlyArray<AgentProcess>;
}

export const EditNotice = ({ message, processes }: Props) => {
  const stopping = stoppingNames(processes, message.createdAt);
  return (
    <div className="flex gap-2 px-4 py-3">
      <span className="flex h-5 shrink-0 items-center text-warning">
        <Icon icon={Alert02Icon} />
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-x-2">
        <p>Replaces this and later messages</p>
        <p className="min-w-0 wrap-anywhere text-subtle">
          {stopping === null ? "Everything else stays" : `${stopping} will stop, but everything else stays`}
        </p>
      </div>
    </div>
  );
};
