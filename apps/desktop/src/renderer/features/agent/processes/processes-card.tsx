import type { AgentProcess } from "@starlight/client";
import { cn, Collapsible, PanelCard, useHeld } from "@starlight/ui";
import { FAILED } from "#renderer/features/agent/status-looks.ts";
import { formatNumber } from "#renderer/lib/format.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { isLive, isShownServer, isUndismissedCrash, oldestServers } from "./chat-processes.ts";
import { ServerList } from "./server-list.tsx";

const processesPanel = definePanel("chat.processes");

const Summary = ({ servers }: { readonly servers: ReadonlyArray<AgentProcess> }) => {
  const crashed = servers.filter(isUndismissedCrash).length;
  return (
    <span className={cn("px-1 text-xs tabular-nums", crashed > 0 ? FAILED.color : "text-subtle")}>
      {crashed > 0
        ? `${formatNumber(crashed)} crashed`
        : `${formatNumber(servers.filter(isLive).length)} running`}
    </span>
  );
};

interface Props {
  readonly chatId: string;
  readonly processes: ReadonlyArray<AgentProcess>;
}

export const ProcessesCard = ({ chatId, processes }: Props) => {
  const card = usePanel(processesPanel);
  const shown = processes.some(isShownServer);
  const servers = oldestServers(useHeld(processes, !shown));

  return (
    <Collapsible.Root open={shown} className="contents">
      <Collapsible.Panel className="-mt-2">
        <div inert={!shown} className="pt-2">
          <PanelCard title="Processes" aside={card.open ? null : <Summary servers={servers} />} {...card}>
            <ServerList chatId={chatId} servers={servers} />
          </PanelCard>
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
};
