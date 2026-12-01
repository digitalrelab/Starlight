import { Navigation03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Menu } from "@starlight/ui";
import { createContext, use } from "react";

export const AskAgentContext = createContext<((projectId: string, text: string) => void) | null>(null);

interface Props {
  readonly projectId: string;
  readonly readMentions: () => ReadonlyArray<string>;
  readonly disabled?: boolean;
}

export const AskAgentMenuItem = ({ projectId, readMentions, disabled = false }: Props) => {
  const askAgent = use(AskAgentContext);
  if (!askAgent) throw new Error("Ask Agent needs an AskAgentContext.");
  const ask = () => {
    const mentions = readMentions().map((mention) => `${mention} `);
    askAgent(projectId, mentions.join(""));
  };
  return (
    <Menu.Item icon={Navigation03Icon} disabled={disabled} onClick={ask}>
      Ask Agent
    </Menu.Item>
  );
};
