import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProvider, ChatTitleSource } from "@starlight/client";
import { Button, Icon, Menu } from "@starlight/ui";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

interface Choice {
  readonly label: string;
  readonly source: ChatTitleSource;
}

const GENERAL: ReadonlyArray<Choice> = [
  { label: "Automatic", source: { _tag: "Automatic" } },
  { label: "First message", source: { _tag: "FirstMessage" } },
];

const keyOf = (source: ChatTitleSource) =>
  source._tag === "Model" ? `${source.provider}/${source.model}` : source._tag;

const choicesOf = ({ id: provider, models }: AgentProvider, selected: string) =>
  models
    .map(({ id: model, name, legacy }) => ({
      label: name,
      source: { _tag: "Model", provider, model } as const,
      legacy,
    }))
    .filter(({ source, legacy }) => !legacy || keyOf(source) === selected);

const Choices = ({ choices }: { readonly choices: ReadonlyArray<Choice> }) =>
  choices.map(({ label, source }) => (
    <Menu.RadioItem key={keyOf(source)} value={keyOf(source)} closeOnClick>
      {label}
    </Menu.RadioItem>
  ));

export const ChatTitlePicker = () => {
  const { queries, mutations } = useStarlight();
  const { data: source } = useSuspenseQuery(queries.chatTitleSource());
  const { data: providers = [] } = useQuery(queries.agentProviders());
  const setSource = useMutation({
    ...mutations.setChatTitleSource(),
    meta: { failure: "Couldn’t change how chats are named" },
  });

  const selected = keyOf(source);
  const groups = providers
    .filter(({ status }) => status._tag === "Ready")
    .map((provider) => ({ provider, choices: choicesOf(provider, selected) }));
  const all = [...GENERAL, ...groups.flatMap(({ choices }) => choices)];
  const choiceAt = (key: string) => all.find((choice) => keyOf(choice.source) === key);
  const label = choiceAt(selected)?.label ?? (source._tag === "Model" ? source.model : selected);

  return (
    <Menu.Root>
      <Menu.Trigger render={<Button intent="secondary" aria-label={`Chat titles: ${label}`} />}>
        {label}
        <Icon icon={ArrowDown01Icon} size={14} className="ml-1 text-subtlest" />
      </Menu.Trigger>
      <Menu.Popup align="end">
        <Menu.RadioGroup
          value={selected}
          onValueChange={(key) => {
            const choice = choiceAt(key);
            if (choice) setSource.mutate(choice.source);
          }}
        >
          <Choices choices={GENERAL} />
          {groups.map(({ provider, choices }) => (
            <Menu.Group key={provider.id}>
              <Menu.GroupLabel>{provider.name}</Menu.GroupLabel>
              <Choices choices={choices} />
            </Menu.Group>
          ))}
        </Menu.RadioGroup>
      </Menu.Popup>
    </Menu.Root>
  );
};
