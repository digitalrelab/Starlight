import type { AgentProcess } from "@starlight/client";
import { cn, PanelCard, useHeld } from "@starlight/ui";
import { FAILED } from "#renderer/features/agent/status-looks.ts";
import { CardReveal } from "#renderer/features/inspector/cards.tsx";
import { formatNumber } from "#renderer/lib/format.ts";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";
import { isLive, isShownServer, isUndismissedCrash, serversByStart } from "./chat-processes.ts";
import { ServerList } from "./server-list.tsx";

const processesPanel = definePanel("chat.processes");

const ServerStatus = ({ servers }: { readonly servers: ReadonlyArray<AgentProcess> }) => {
  const crashed = servers.filter(isUndismissedCrash).length;
  return (
    <span className={cn("px-1 text-sm tabular-nums", crashed > 0 ? FAILED.color : "text-subtle")}>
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
  const servers = serversByStart(useHeld(processes, !shown));

  return (
    <CardReveal open={shown}>
      <PanelCard title="Processes" aside={card.open ? null : <ServerStatus servers={servers} />} {...card}>
        <ServerList chatId={chatId} servers={servers} />
      </PanelCard>
    </CardReveal>
  );
};
