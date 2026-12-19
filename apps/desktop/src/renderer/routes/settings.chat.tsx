import { useStore } from "@starlight/store";
import { Item, Switch } from "@starlight/ui";
import { createFileRoute } from "@tanstack/react-router";
import { AccessSetting } from "#renderer/features/agent/access-setting.tsx";
import { DELIVERY_DESCRIPTIONS, enterDelivery } from "#renderer/features/agent/delivery.ts";
import { SuggestionSetting } from "#renderer/features/agent/suggestion-setting.tsx";
import { thinking } from "#renderer/features/agent/thinking.ts";
import { TitleSettings } from "#renderer/features/agent/title-settings.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";

export const Route = createFileRoute("/settings/chat")({
  loader: ({ context: { queryClient, queries } }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.agentAccess()),
      queryClient.ensureQueryData(queries.chatNaming()),
      queryClient.ensureQueryData(queries.messageSuggestionsEnabled()),
    ]),
  component: Chat,
});

function Chat() {
  const delivery = useStore(enterDelivery);
  return (
    <SettingsPage title="Chat">
      <Item.Group title="Agents">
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
          <Item.Root>
            <Item.Content>
              <Item.Title htmlFor="queue">Queue new messages</Item.Title>
              <Item.Description>{DELIVERY_DESCRIPTIONS[delivery]}</Item.Description>
            </Item.Content>
            <Switch
              id="queue"
              checked={delivery === "queue"}
              onCheckedChange={(checked) => enterDelivery.set(checked ? "queue" : "steer")}
            />
          </Item.Root>
          <SuggestionSetting />
          <AccessSetting />
        </Item.List>
      </Item.Group>
      <TitleSettings />
    </SettingsPage>
  );
}
