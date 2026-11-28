import type { AgentProvider } from "@starlight/client";
import { Button, Card } from "@starlight/ui";
import { Link } from "@tanstack/react-router";

const messageOf = (providers: ReadonlyArray<AgentProvider>) =>
  providers.length === 1 && providers[0]
    ? `Set up ${providers[0].name} to continue this chat.`
    : "Set up an agent to start chatting.";

export const NoProvider = ({ providers }: { readonly providers: ReadonlyArray<AgentProvider> }) => (
  <Card className="flex items-center justify-between gap-4 rounded-xl p-3 pl-4">
    <p className="text-default">{messageOf(providers)}</p>
    <Button intent="secondary" render={<Link to="/settings/providers" />}>
      Set up
    </Button>
  </Card>
);
