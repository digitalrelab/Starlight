import { Item, Switch } from "@starlight/ui";
import { createFileRoute } from "@tanstack/react-router";
import { thinking } from "#renderer/features/agent/thinking.ts";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStore } from "#renderer/lib/store.ts";

export const Route = createFileRoute("/settings/chat")({
  component: Chat,
});

function Chat() {
  return (
    <SettingsPage title="Chat">
      <Item.List>
        <Item.Root>
          <Item.Content>
            <Item.Title htmlFor="thinking">Show thinking</Item.Title>
            <Item.Description>Include a summary of how the agent worked out its reply</Item.Description>
          </Item.Content>
          <Switch
            id="thinking"
            checked={useStore(thinking) === "show"}
            onCheckedChange={(checked) => thinking.set(checked ? "show" : "hide")}
          />
        </Item.Root>
      </Item.List>
    </SettingsPage>
  );
}
