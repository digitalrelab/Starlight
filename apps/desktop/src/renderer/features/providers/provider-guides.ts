import { ClaudeCodeProvider, CodexProvider } from "@starlight/client";

interface ProviderGuide {
  readonly installUrl: string;
  readonly signIn: string;
}

const guides: Record<string, ProviderGuide> = {
  [ClaudeCodeProvider]: { installUrl: "https://code.claude.com/docs/en/setup", signIn: "claude auth login" },
  [CodexProvider]: { installUrl: "https://developers.openai.com/codex/cli", signIn: "codex login" },
};

export const providerGuide = (id: string) => guides[id];
