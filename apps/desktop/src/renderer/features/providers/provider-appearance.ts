import { ClaudeCodeProvider, CodexProvider } from "@starlight/client";
import { BotIcon, ChatGptIcon, ClaudeIcon, type IconProps } from "@starlight/icons";

interface ProviderAppearance {
  readonly icon: IconProps["icon"];
  readonly color: string;
  readonly tile: string;
}

const appearances: Record<string, ProviderAppearance> = {
  [ClaudeCodeProvider]: {
    icon: ClaudeIcon,
    color: "text-accent-orange",
    tile: "bg-(--text-color-accent-orange)/12 text-accent-orange",
  },
  [CodexProvider]: { icon: ChatGptIcon, color: "text-default", tile: "bg-neutral text-default" },
};

const fallback: ProviderAppearance = { icon: BotIcon, color: "text-subtle", tile: "bg-neutral text-subtle" };

export const providerAppearance = (id: string) => appearances[id] ?? fallback;
