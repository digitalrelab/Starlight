import { type Chat, chatReference } from "@starlight/client";
import { createStore } from "@starlight/store";
import { RenameDialog } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { renameInline } from "#renderer/lib/inline-renames.ts";
import { useRequest } from "#renderer/lib/use-request.ts";

type Renamed = Pick<Chat, "id" | "title">;

const renameRequest = createStore<Renamed | null>(null);

export const requestChatRename = (chat: Renamed) => {
  if (!renameInline(chatReference(chat.id))) renameRequest.set(chat);
};

export const ChatRenameDialog = () => {
  const { mutations } = useStarlight();
  const { shown, ...dialog } = useRequest(renameRequest);
  const { mutate: rename } = useMutation({
    ...mutations.renameChat(),
    meta: { failure: "Couldn’t rename the chat" },
  });
  return shown ? (
    <RenameDialog
      open={dialog.open}
      onOpenChange={dialog.onClose}
      noun="chat"
      value={shown.title}
      onRename={(title) => rename({ chatId: shown.id, title })}
    />
  ) : null;
};
