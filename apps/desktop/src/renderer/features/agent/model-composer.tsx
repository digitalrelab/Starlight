import type { Chat, ChatPrompt, ModelChoice } from "@starlight/client";
import type { ReactNode, Ref } from "react";
import { useModelChoice } from "#renderer/features/providers/model-choice.ts";
import { ModelPicker } from "#renderer/features/providers/model-picker.tsx";
import { NoProvider } from "#renderer/features/providers/no-provider.tsx";
import type { ChatDraft } from "./chat-drafts.ts";
import { Composer, type ComposerHandle } from "./composer.tsx";

interface Props {
  readonly projectId: string;
  readonly chat?: Chat;
  readonly draft: ChatDraft;
  readonly placeholder: string;
  readonly autoFocus?: boolean;
  readonly prefersSteer?: boolean;
  readonly keepsDraft?: boolean;
  readonly actions?: ReactNode;
  readonly onStop?: (() => void) | undefined;
  readonly onCancel?: () => void;
  readonly onSubmit: (prompt: ChatPrompt, model: ModelChoice, steer: boolean) => Promise<unknown>;
  readonly ref?: Ref<ComposerHandle>;
}

export const ModelComposer = ({
  projectId,
  chat,
  autoFocus = true,
  actions,
  onSubmit,
  ...composer
}: Props) => {
  const { chatProvider, providers, choice, choose } = useModelChoice(chat);
  return choice ? (
    <Composer
      {...composer}
      projectId={projectId}
      workingProjectId={chat?.workingProjectId ?? projectId}
      autoFocus={autoFocus}
      actions={
        <>
          {actions}
          <ModelPicker providers={providers} choice={choice} onChoose={choose} />
        </>
      }
      onSubmit={(prompt, steer) => onSubmit(prompt, choice, steer)}
    />
  ) : (
    <NoProvider chatProvider={chatProvider} />
  );
};
