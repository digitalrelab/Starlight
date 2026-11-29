import { useStore } from "@starlight/store";
import { Item, Switch } from "@starlight/ui";
import { createFileRoute } from "@tanstack/react-router";
import { ACCESS_LABELS, ACCESS_LEVELS, defaultAccess } from "#renderer/features/agent/access.ts";
import { thinking } from "#renderer/features/agent/thinking.ts";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { SettingsSelect } from "#renderer/features/settings/settings-select.tsx";

export const Route = createFileRoute("/settings/chat")({
  component: Chat,
});

function Chat() {
  return (
    <SettingsPage title="Chat">
      <Item.List>
        <Item.Root>
          <Item.Content>
            <Item.Title htmlFor="access">Access for new chats</Item.Title>
            <Item.Description>What agents can do without asking you in a project</Item.Description>
          </Item.Content>
          <SettingsSelect
            id="access"
            values={ACCESS_LEVELS}
            labels={ACCESS_LABELS}
            value={useStore(defaultAccess)}
            onValueChange={defaultAccess.set}
          />
        </Item.Root>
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
