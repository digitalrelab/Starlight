import { Navigation03Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Crumb } from "@starlight/client";
import { Menu } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { createContext, use } from "react";
import { entryMention } from "#renderer/features/references/entry-mention.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const AskAgentContext = createContext<((projectId: string, text: string) => void) | null>(null);

interface Props<Mentioned extends Crumb> {
  readonly projectId: string;
  readonly trailOf: (entry: Mentioned) => ReadonlyArray<Crumb>;
  readonly readEntries: () => ReadonlyArray<Mentioned>;
}

export const AskAgentMenuItem = <Mentioned extends Crumb>({
  projectId,
  trailOf,
  readEntries,
}: Props<Mentioned>) => {
  const { queries } = useStarlight();
  const { data: project } = useQuery(queries.project(projectId));
  const askAgent = use(AskAgentContext);
  if (!askAgent) throw new Error("Ask Agent needs an AskAgentContext.");
  const ask = () => {
    if (!project) return;
    const mentions = readEntries().map((entry) => `${entryMention(project, trailOf(entry), entry)} `);
    askAgent(projectId, mentions.join(""));
  };
  return (
    <Menu.Item icon={Navigation03Icon} disabled={!project} onClick={ask}>
      Ask Agent
    </Menu.Item>
  );
};
