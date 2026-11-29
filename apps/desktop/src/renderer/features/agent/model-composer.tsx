import type { Chat, ChatPrompt, ModelChoice } from "@starlight/client";
import type { ReactNode } from "react";
import { useModelChoice } from "#renderer/features/providers/model-choice.ts";
import { ModelPicker } from "#renderer/features/providers/model-picker.tsx";
import { NoProvider } from "#renderer/features/providers/no-provider.tsx";
import type { ChatDraft } from "./chat-drafts.ts";
import { Composer } from "./composer.tsx";

interface Props {
  readonly projectId: string;
  readonly chat?: Chat;
  readonly draft: ChatDraft;
  readonly placeholder: string;
  readonly actions?: ReactNode;
  readonly onStop?: (() => void) | undefined;
  readonly onSubmit: (prompt: ChatPrompt, model: ModelChoice) => Promise<unknown>;
}

export const ModelComposer = ({ projectId, chat, draft, placeholder, actions, onStop, onSubmit }: Props) => {
  const { chatProvider, providers, choice, choose } = useModelChoice(chat);
  return choice ? (
    <Composer
      projectId={projectId}
      workingProjectId={chat?.workingProjectId ?? projectId}
      draft={draft}
      placeholder={placeholder}
      autoFocus
      onStop={onStop}
      actions={
        <>
          {actions}
          <ModelPicker providers={providers} choice={choice} onChoose={choose} />
        </>
      }
      onSubmit={(prompt) => onSubmit(prompt, choice)}
    />
  ) : (
    <NoProvider chatProvider={chatProvider} />
  );
};
