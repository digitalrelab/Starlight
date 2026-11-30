import type { Chat } from "@starlight/client";
import { type FinalFocus, InlineNameField } from "@starlight/ui";
import { notifyManager, useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly chat: Chat;
  readonly onEnd: () => void;
  readonly finalFocus: FinalFocus;
  readonly className: string;
}

export const ChatNameField = ({ chat: { id, title }, onEnd, ...field }: Props) => {
  const { mutations } = useStarlight();
  const save = useMutation(mutations.renameChat());
  return (
    <InlineNameField
      {...field}
      label="Chat title"
      name={title}
      failureTitle="Couldn’t rename the chat"
      onSave={(next) => save.mutateAsync({ chatId: id, title: next })}
      onEnd={notifyManager.batchCalls(onEnd)}
    />
  );
};
