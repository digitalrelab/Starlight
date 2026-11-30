import { type Chat, type ChatMessage, entryKey, entryName, fileKindOf } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { DiffView } from "#renderer/features/diffs/diff-view.tsx";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import type { ChatEditsItem, ChatItem } from "#renderer/features/navigation/chat-links.ts";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { ViewerFrame } from "#renderer/features/viewer/viewer-frame.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { editedFilesIn } from "./edited-files-in.ts";
import { OpenFileActions } from "./open-file-actions.tsx";

interface ChangesProps {
  readonly chatId: string;
  readonly item: ChatEditsItem;
}

const Changes = ({ chatId, item: { messageId, ref } }: ChangesProps) => {
  const { queries } = useStarlight();
  const { data: hunks, isError } = useQuery(queries.chatEdits(chatId, messageId, ref));
  const kind = fileKindOf(entryName(ref));
  if (isError) return <Notice kind={kind}>Can’t show these changes</Notice>;
  if (hunks === undefined) return null;
  return hunks.length > 0 ? (
    <DiffView hunks={hunks.map((lines) => ({ start: null, lines }))} />
  ) : (
    <Notice kind={kind}>No lines to show</Notice>
  );
};

interface Props {
  readonly chat: Chat;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly item: ChatEditsItem;
  readonly onShow: (item: ChatItem) => void;
  readonly onClose: () => void;
}

export const EditsViewer = ({ chat, messages, item, onShow, onClose }: Props) => {
  const { messageId, ref } = item;
  const key = entryKey(ref);
  const files = editedFilesIn(messages.find(({ id }) => id === messageId)?.parts ?? []);
  const index = files.findIndex((file) => entryKey(file.ref) === key);
  const file = files[index];
  const previous = files[index - 1];
  const next = index < 0 ? undefined : files[index + 1];

  return (
    <ViewerFrame
      backTo={chat.title}
      title={
        <>
          <span className="truncate">{entryName(ref)}</span>
          {file ? <LineCounts {...file} /> : null}
        </>
      }
      actions={<OpenFileActions file={ref} onShow={onShow} />}
      pager={
        files.length > 1
          ? {
              onPrevious: previous && (() => onShow({ ...item, ref: previous.ref })),
              onNext: next && (() => onShow({ ...item, ref: next.ref })),
            }
          : null
      }
      onClose={onClose}
    >
      <Changes key={key} chatId={chat.id} item={item} />
    </ViewerFrame>
  );
};
