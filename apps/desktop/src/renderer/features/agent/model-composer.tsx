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
  readonly onSubmit: (text: string, model: ModelChoice) => Promise<unknown>;
  readonly ref?: Ref<ComposerHandle>;
}

export const ModelComposer = ({
  projectId,
  chat,
  draft,
  placeholder,
  actions,
  onStop,
  onSubmit,
  ref,
}: Props) => {
  const { chatProvider, providers, choice, choose } = useModelChoice(chat);
  return choice ? (
    <Composer
      ref={ref}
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
      onSubmit={(text) => onSubmit(text, choice)}
    />
  ) : (
    <NoProvider chatProvider={chatProvider} />
  );
};
