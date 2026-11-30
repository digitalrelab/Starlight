import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProvider, ChatTitleSource } from "@starlight/client";
import { Button, Icon, Menu } from "@starlight/ui";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

interface Option {
  readonly key: string;
  readonly label: string;
  readonly source: ChatTitleSource;
}

const AUTOMATIC: Option = { key: "automatic", label: "Automatic", source: { _tag: "Automatic" } };

const FIRST_MESSAGE: Option = {
  key: "first-message",
  label: "First message",
  source: { _tag: "FirstMessage" },
};

const keyOf = (source: ChatTitleSource) => {
  switch (source._tag) {
    case "Automatic":
      return AUTOMATIC.key;
    case "FirstMessage":
      return FIRST_MESSAGE.key;
    case "Model":
      return `${source.provider}/${source.model}`;
  }
};

const optionsOf = ({ id: provider, models }: AgentProvider, selected: string) =>
  models.flatMap(({ id: model, name, legacy }): ReadonlyArray<Option> => {
    const source: ChatTitleSource = { _tag: "Model", provider, model };
    const key = keyOf(source);
    return legacy && key !== selected ? [] : [{ key, label: name, source }];
  });

const Options = ({ options }: { readonly options: ReadonlyArray<Option> }) =>
  options.map(({ key, label }) => (
    <Menu.RadioItem key={key} value={key} closeOnClick>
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
  const general = [AUTOMATIC, FIRST_MESSAGE];
  const groups = providers
    .filter(({ status }) => status._tag === "Ready")
    .map((provider) => ({ provider, options: optionsOf(provider, selected) }));
  const options = [...general, ...groups.flatMap((group) => group.options)];
  const fallback = source._tag === "Model" ? source.model : "";
  const label = options.find(({ key }) => key === selected)?.label ?? fallback;

  return (
    <Menu.Root>
      <Menu.Trigger render={<Button intent="secondary" aria-label={`Chat titles: ${label}`} />}>
        {label}
        <Icon icon={ArrowDown01Icon} size={14} className="ml-1 text-subtlest" />
      </Menu.Trigger>
      <Menu.Popup align="end">
        <Menu.RadioGroup
          value={selected}
          onValueChange={(next) => {
            const chosen = options.find(({ key }) => key === next);
            if (chosen) setSource.mutate(chosen.source);
          }}
        >
          <Options options={general} />
          {groups.map(({ provider, options: models }) => (
            <Menu.Group key={provider.id}>
              <Menu.GroupLabel>{provider.name}</Menu.GroupLabel>
              <Options options={models} />
            </Menu.Group>
          ))}
        </Menu.RadioGroup>
      </Menu.Popup>
    </Menu.Root>
  );
};
