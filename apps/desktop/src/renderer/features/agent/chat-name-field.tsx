import type { Chat } from "@starlight/client";
import { InlineNameField } from "@starlight/ui";
import { notifyManager, useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly chat: Chat;
  readonly onEnd: () => void;
  readonly className: string;
}

export const ChatNameField = ({ chat: { id, title }, onEnd, className }: Props) => {
  const { mutations } = useStarlight();
  const save = useMutation(mutations.renameChat());
  return (
    <InlineNameField
      label="Chat title"
      name={title}
      saving={save.isPending}
      failure={save.isError ? { name: save.variables.title, message: save.error.message } : null}
      failureTitle="Couldn’t rename the chat"
      onSave={(next) => save.mutateAsync({ chatId: id, title: next })}
      onEnd={notifyManager.batchCalls(onEnd)}
      className={className}
    />
  );
};
