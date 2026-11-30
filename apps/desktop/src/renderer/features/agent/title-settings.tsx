import { lightModelIn } from "@starlight/client";
import { Button, Item, Switch } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { ModelPicker } from "#renderer/features/providers/model-picker.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const TitleSettings = () => {
  const { queries, mutations } = useStarlight();
  const { data: naming } = useSuspenseQuery(queries.chatNaming());
  const { data } = useSuspenseQuery(queries.agentProviders());
  const { mutate: setNaming } = useMutation({
    ...mutations.setChatNaming(),
    meta: { failure: "Couldn’t change how chats are named" },
  });
  const providers = data.filter(({ status }) => status._tag === "Ready");

  return (
    <Item.Group title="Titles">
      <Item.List>
        <Item.Root>
          <Item.Content>
            <Item.Title htmlFor="ai-titles">AI titles</Item.Title>
            <Item.Description>Name new chats and their branches with AI</Item.Description>
          </Item.Content>
          <Switch
            id="ai-titles"
            checked={naming.enabled}
            onCheckedChange={(enabled) => setNaming({ ...naming, enabled })}
          />
        </Item.Root>
        <Item.Reveal open={naming.enabled && providers.length > 0}>
          <Item.Root>
            <Item.Content>
              <Item.Title id="title-model">Model</Item.Title>
              <Item.Description>
                {naming.model
                  ? "Its provider gets the first message of every new chat"
                  : "Matches the chat’s provider"}
              </Item.Description>
            </Item.Content>
            <ModelPicker
              providers={providers}
              choice={naming.model}
              onChoose={(model) => setNaming({ ...naming, model })}
              defaultChoice={{
                label: "Match the chat’s provider",
                models: providers.map(({ id, models }) => ({
                  provider: id,
                  name: lightModelIn(models)?.name ?? "Chat’s model",
                })),
                onChoose: () => setNaming({ ...naming, model: null }),
              }}
              trigger={<Button intent="secondary" aria-describedby="title-model" />}
            />
          </Item.Root>
        </Item.Reveal>
      </Item.List>
    </Item.Group>
  );
};
