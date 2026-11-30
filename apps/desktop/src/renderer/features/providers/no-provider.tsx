import type { AgentProvider } from "@starlight/client";
import { buttonStyle, Card } from "@starlight/ui";
import { Link } from "@tanstack/react-router";

export const NoProvider = ({ chatProvider }: { readonly chatProvider: AgentProvider | undefined }) => (
  <Card className="flex items-center justify-between gap-4 rounded-xl p-3 pl-5">
    <p className="text-default">
      {chatProvider
        ? `Set up ${chatProvider.name} to continue this chat.`
        : "Set up an agent to start chatting."}
    </p>
    <Link to="/settings/providers" className={buttonStyle("secondary")}>
      Set up
    </Link>
  </Card>
);
