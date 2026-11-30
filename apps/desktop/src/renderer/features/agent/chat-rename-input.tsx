import type { ChatSummary } from "@starlight/client";
import { RenameInput } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly chat: Pick<ChatSummary, "id" | "title">;
  readonly onClose: () => void;
  readonly className?: string;
}

export const ChatRenameInput = ({ chat: { id, title }, onClose, className }: Props) => {
  const { mutations } = useStarlight();
  const rename = useMutation({ ...mutations.renameChat(), meta: { failure: "Couldn’t rename the chat" } });
  return (
    <RenameInput
      autoFocus
      value={title}
      aria-label="Chat title"
      onRename={(next) => rename.mutate({ chatId: id, title: next })}
      onClose={onClose}
      className={className}
    />
  );
};
