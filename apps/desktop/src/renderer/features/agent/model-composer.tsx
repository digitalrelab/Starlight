import type { Chat, ModelChoice } from "@starlight/client";
import type { Store } from "@starlight/store";
import type { ReactNode } from "react";
import { useModelChoice } from "#renderer/features/providers/model-choice.ts";
import { ModelPicker } from "#renderer/features/providers/model-picker.tsx";
import { NoProvider } from "#renderer/features/providers/no-provider.tsx";
import { Composer } from "./composer.tsx";

interface Props {
  readonly projectId: string;
  readonly chat?: Chat;
  readonly draft: Store<string>;
  readonly placeholder: string;
  readonly workplace?: ReactNode;
  readonly onStop?: (() => void) | undefined;
  readonly onSubmit: (text: string, model: ModelChoice) => Promise<unknown>;
}

export const ModelComposer = ({
  projectId,
  chat,
  draft,
  placeholder,
  workplace,
  onStop,
  onSubmit,
}: Props) => {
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
          {workplace}
          <ModelPicker providers={providers} choice={choice} onChoose={choose} />
        </>
      }
      onSubmit={(text) => onSubmit(text, choice)}
    />
  ) : (
    <NoProvider chatProvider={chatProvider} />
  );
};
