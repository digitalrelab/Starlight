import { NavigationIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { createContext, use } from "react";

export const AskAgentContext = createContext<((projectId: string, text: string) => void) | null>(null);

export const useAskAgent = () => {
  const askAgent = use(AskAgentContext);
  if (!askAgent) throw new Error("Ask Agent needs an AskAgentContext.");
  return askAgent;
};

interface Props {
  readonly projectId: string;
  readonly readMentions: (() => ReadonlyArray<string>) | undefined;
}

export const AskAgentMenuItem = ({ projectId, readMentions }: Props) => {
  const askAgent = useAskAgent();
  const ask =
    readMentions &&
    (() => {
      const mentions = readMentions().map((mention) => `${mention} `);
      askAgent(projectId, mentions.join(""));
    });
  return (
    <Menu.Item icon={NavigationIcon} disabled={!ask} onClick={ask}>
      Ask Agent
    </Menu.Item>
  );
};
