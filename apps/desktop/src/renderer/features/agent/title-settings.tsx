import { type AgentProvider, lightModelIn } from "@starlight/client";
import { Item, Switch } from "@starlight/ui";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { TitleModelPicker } from "./title-model-picker.tsx";

const describeAutomaticModel = ({ name, models }: AgentProvider) =>
  `${lightModelIn(models)?.name ?? "Chat’s model"} for ${name}`;

export const TitleSettings = () => {
  const { queries, mutations, subscriptions } = useStarlight();
  useEffect(() => subscriptions.chatNamingFailure(), [subscriptions]);
  const { data: failure } = useQuery(queries.chatNamingFailure());
  const { data: naming } = useSuspenseQuery(queries.chatNaming());
  const { data = [] } = useQuery(queries.agentProviders());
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
                  : providers.map(describeAutomaticModel).join(", ")}
              </Item.Description>
              {failure ? (
                <Item.Description role="status" className="text-warning">
                  {failure.model} couldn’t name the last chat. {failure.reason}
                </Item.Description>
              ) : null}
            </Item.Content>
            <TitleModelPicker
              providers={providers}
              choice={naming.model}
              onChoose={(model) => setNaming({ ...naming, model })}
              describedBy="title-model"
            />
          </Item.Root>
        </Item.Reveal>
      </Item.List>
    </Item.Group>
  );
};
