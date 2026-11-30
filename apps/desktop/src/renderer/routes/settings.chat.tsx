import { useStore } from "@starlight/store";
import { Item, Switch } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ACCESS_LABELS, ACCESS_LEVELS, useSetAccess } from "#renderer/features/agent/access.ts";
import { ChatTitlePicker } from "#renderer/features/agent/chat-title-picker.tsx";
import { DELIVERIES, DELIVERY_LABELS, enterDelivery } from "#renderer/features/agent/delivery.ts";
import { thinking } from "#renderer/features/agent/thinking.ts";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { SettingsSelect } from "#renderer/features/settings/settings-select.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/chat")({
  loader: ({ context: { queryClient, queries } }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.agentAccess()),
      queryClient.ensureQueryData(queries.chatTitleSource()),
    ]),
  component: Chat,
});

function Chat() {
  const { queries } = useStarlight();
  const { data: access } = useSuspenseQuery(queries.agentAccess());
  const setAccess = useSetAccess();
  return (
    <SettingsPage title="Chat">
      <Item.List>
        <Item.Root>
          <Item.Content>
            <Item.Title htmlFor="access">Agent access</Item.Title>
            <Item.Description>What agents can do without asking you in a project</Item.Description>
          </Item.Content>
          <SettingsSelect
            id="access"
            values={ACCESS_LEVELS}
            labels={ACCESS_LABELS}
            value={access}
            onValueChange={setAccess.mutate}
          />
        </Item.Root>
        <Item.Root>
          <Item.Content>
            <Item.Title>Chat titles</Item.Title>
            <Item.Description>
              Automatic uses a lightweight model from the chat’s provider. If you choose a model, its provider
              gets the first message of every new chat. Both also name branches for separate copies.
            </Item.Description>
          </Item.Content>
          <ChatTitlePicker />
        </Item.Root>
        <Item.Root>
          <Item.Content>
            <Item.Title htmlFor="enter-delivery">Enter while an agent is replying</Item.Title>
            <Item.Description>
              Queue sends your message after the reply. Steer adds it to the current reply. ⌘Enter does the
              other.
            </Item.Description>
          </Item.Content>
          <SettingsSelect
            id="enter-delivery"
            values={DELIVERIES}
            labels={DELIVERY_LABELS}
            value={useStore(enterDelivery)}
            onValueChange={enterDelivery.set}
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
