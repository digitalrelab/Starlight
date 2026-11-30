import type { Chat, ModelChoice } from "@starlight/client";
import type { Store } from "@starlight/store";
import type { ReactNode, Ref } from "react";
import { useModelChoice } from "#renderer/features/providers/model-choice.ts";
import { ModelPicker } from "#renderer/features/providers/model-picker.tsx";
import { NoProvider } from "#renderer/features/providers/no-provider.tsx";
import { Composer, type ComposerHandle } from "./composer.tsx";

interface Props {
  readonly projectId: string;
  readonly chat?: Chat;
  readonly draft: Store<string>;
  readonly placeholder: string;
  readonly actions?: ReactNode;
  readonly onStop?: (() => void) | undefined;
  readonly onSubmit: (text: string, model: ModelChoice, steer: boolean) => Promise<unknown>;
  readonly ref?: Ref<ComposerHandle>;
}

export const ModelComposer = ({ projectId, chat, actions, onSubmit, ...composer }: Props) => {
  const { chatProvider, providers, choice, choose } = useModelChoice(chat);
  return choice ? (
    <Composer
      {...composer}
      projectId={projectId}
      workingProjectId={chat?.workingProjectId ?? projectId}
      autoFocus
      actions={
        <>
          {actions}
          <ModelPicker providers={providers} choice={choice} onChoose={choose} />
        </>
      }
      onSubmit={(text, steer) => onSubmit(text, choice, steer)}
    />
  ) : (
    <NoProvider chatProvider={chatProvider} />
  );
};
