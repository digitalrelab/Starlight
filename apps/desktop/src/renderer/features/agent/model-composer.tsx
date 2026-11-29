import type { Chat, ModelChoice } from "@starlight/client";
import type { Store } from "@starlight/store";
import type { ReactNode } from "react";
import { useModelChoice } from "#renderer/features/providers/model-choice.ts";
import { ModelPicker } from "#renderer/features/providers/model-picker.tsx";
import { NoProvider } from "#renderer/features/providers/no-provider.tsx";
import { Composer } from "./composer.tsx";

interface Props {
  readonly projectId: string | null;
  readonly chat?: Chat;
  readonly draft: Store<string>;
  readonly placeholder: string;
  readonly context?: ReactNode;
  readonly onStop?: (() => void) | undefined;
  readonly onSubmit: (text: string, model: ModelChoice) => Promise<unknown>;
}

export const ModelComposer = ({ projectId, chat, draft, placeholder, context, onStop, onSubmit }: Props) => {
  const { chatProvider, providers, choice, choose } = useModelChoice(chat);
  return choice ? (
    <Composer
      projectId={projectId}
      draft={draft}
      placeholder={placeholder}
      autoFocus
      onStop={onStop}
      actions={
        <>
          <div className="mr-auto flex min-w-0 gap-1">{context}</div>
          <ModelPicker providers={providers} choice={choice} onChoose={choose} />
        </>
      }
      onSubmit={(text) => onSubmit(text, choice)}
    />
  ) : (
    <NoProvider chatProvider={chatProvider} />
  );
};
