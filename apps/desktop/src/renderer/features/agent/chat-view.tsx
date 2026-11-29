import { chatReference } from "@starlight/client";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { type ChatItem, chatItemLink, chatLink } from "#renderer/features/navigation/chat-links.ts";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { EntryLinkContext, type EntryLinkOf } from "#renderer/features/references/entry-link-context.ts";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { useCloseViewer } from "#renderer/features/viewer/use-close-viewer.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { ApprovalTray } from "./approvals/approval-tray.tsx";
import { chatDraft } from "./chat-drafts.ts";
import { ChatPanel } from "./chat-panel.tsx";
import { useMarkRead } from "./chat-status.ts";
import { ChatViewer } from "./chat-viewer.tsx";
import { EditsViewer } from "./edits-viewer.tsx";
import { ModelComposer } from "./model-composer.tsx";
import { Transcript, type TranscriptHandle } from "./transcript.tsx";

interface Props {
  readonly chatId: string;
  readonly item: ChatItem | null;
}

export const ChatView = ({ chatId, item }: Props) => {
  const { queries, mutations, subscriptions } = useStarlight();
  useEffect(() => subscriptions.chat(chatId), [subscriptions, chatId]);
  const { data: detail } = useSuspenseQuery(queries.chat(chatId));
  const send = useMutation(mutations.sendMessage());
  const stop = useMutation({ ...mutations.stopReply(), meta: { failure: "Couldn’t stop the reply" } });
  const [trayHeight, setTrayHeight] = useState<number | null>(null);
  const { id, projectId, title } = detail.chat;
  const transcript = useRef<TranscriptHandle>(null);
  useMarkRead(id);

  const navigate = useNavigate();
  const openLink = (opened: ChatItem) => ({
    ...chatItemLink(detail.chat, opened),
    state: { closesToPrevious: true },
  });
  const linkOf: EntryLinkOf = (located) =>
    located.location && located.entry.kind === "file"
      ? openLink({ _tag: "File", ref: located.entry.ref })
      : entryLink(located);
  const show = (shown: ChatItem) =>
    void navigate({ ...chatItemLink(detail.chat, shown), replace: true, state: true });
  const close = useCloseViewer(() => void navigate({ ...chatLink(detail.chat), replace: true }));
  const viewer = { chat: detail.chat, messages: detail.messages, onShow: show, onClose: close };

  return (
    <EntryLinkContext value={linkOf}>
      <PageHeader>
        <span className="truncate font-medium">{title}</span>
        <FavoriteButton projectId={projectId} target={chatReference(id)} name={title} className="ml-1.5" />
      </PageHeader>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <Transcript
            chatId={id}
            messages={detail.messages}
            draft={detail.draft}
            waiting={detail.approvals.length > 0}
            coveredHeight={trayHeight}
            projectId={projectId}
            onOpenImage={(image) => void navigate(openLink({ _tag: "Image", image }))}
            onOpenEdits={(messageId, ref) => void navigate(openLink({ _tag: "Edits", messageId, ref }))}
            ref={transcript}
            className="mx-auto w-full max-w-2xl px-6"
          />
          <div className="mx-auto w-full max-w-2xl px-6 pb-6">
            <div className="relative">
              <ApprovalTray chatId={chatId} approvals={detail.approvals} onHeightChange={setTrayHeight} />
              <ModelComposer
                projectId={projectId}
                chat={detail.chat}
                draft={chatDraft(chatId)}
                placeholder="Reply…"
                onStop={detail.draft === null ? undefined : () => stop.mutate(chatId)}
                onSubmit={(text, model) => {
                  transcript.current?.scrollToEnd();
                  return send.mutateAsync({ chatId, text, model });
                }}
              />
            </div>
          </div>
        </div>
        <ChatPanel projectId={projectId} />
      </div>
      {item?._tag === "Edits" ? <EditsViewer {...viewer} item={item} /> : null}
      {item && item._tag !== "Edits" ? <ChatViewer {...viewer} draft={detail.draft} item={item} /> : null}
    </EntryLinkContext>
  );
};
