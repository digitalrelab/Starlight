import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProvider, ChatNaming } from "@starlight/client";
import { Button, cn, Icon, Menu } from "@starlight/ui";
import { providerAppearance } from "#renderer/features/providers/provider-appearance.ts";

const AUTOMATIC = "automatic";

type Choice = ChatNaming["model"];

const ProviderIcon = ({ provider }: { readonly provider: string }) => {
  const { icon, color } = providerAppearance(provider);
  return <Icon icon={icon} className={cn("shrink-0", color)} />;
};

interface ProviderMenuProps {
  readonly provider: AgentProvider;
  readonly choice: Choice;
  readonly onChoose: (choice: Choice) => void;
}

const ProviderMenu = ({ provider: { id, name, models }, choice, onChoose }: ProviderMenuProps) => {
  const selected = choice?.provider === id ? models.find((model) => model.id === choice.model) : undefined;
  return (
    <Menu.Submenu>
      <Menu.SubmenuTrigger icon={<ProviderIcon provider={id} />} hint={selected?.name}>
        {name}
      </Menu.SubmenuTrigger>
      <Menu.Popup>
        <Menu.RadioGroup
          value={selected?.id ?? ""}
          onValueChange={(next) => {
            const model = models.find((each) => each.id === next);
            if (model) onChoose({ provider: id, model: model.id });
          }}
        >
          {models
            .filter((model) => !model.legacy || model === selected)
            .map((model) => (
              <Menu.RadioItem key={model.id} value={model.id} closeOnClick>
                {model.name}
              </Menu.RadioItem>
            ))}
        </Menu.RadioGroup>
      </Menu.Popup>
    </Menu.Submenu>
  );
};

interface Props {
  readonly providers: ReadonlyArray<AgentProvider>;
  readonly choice: Choice;
  readonly onChoose: (choice: Choice) => void;
  readonly describedBy: string;
}

export const TitleModelPicker = ({ providers, choice, onChoose, describedBy }: Props) => {
  const model = providers
    .find(({ id }) => id === choice?.provider)
    ?.models.find(({ id }) => id === choice?.model);
  return (
    <Menu.Root>
      <Menu.Trigger render={<Button intent="secondary" aria-describedby={describedBy} />}>
        {choice ? <ProviderIcon provider={choice.provider} /> : null}
        {choice ? (model?.name ?? choice.model) : "Automatic"}
        <Icon icon={ArrowDown01Icon} size={14} className="text-subtlest" />
      </Menu.Trigger>
      <Menu.Popup align="end">
        <Menu.RadioGroup value={choice ? "" : AUTOMATIC} onValueChange={() => onChoose(null)}>
          <Menu.RadioItem value={AUTOMATIC} closeOnClick>
            Automatic
          </Menu.RadioItem>
        </Menu.RadioGroup>
        <Menu.Separator />
        {providers.map((provider) => (
          <ProviderMenu key={provider.id} provider={provider} choice={choice} onChoose={onChoose} />
        ))}
      </Menu.Popup>
    </Menu.Root>
  );
};
