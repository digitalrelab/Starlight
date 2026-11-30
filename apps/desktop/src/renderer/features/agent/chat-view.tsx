import { copyIdOf } from "@starlight/client";
import { MediaPlayer } from "@starlight/media-player";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { type ChatItem, chatItemLink, chatLink } from "#renderer/features/navigation/chat-links.ts";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { useModelChoice } from "#renderer/features/providers/model-choice.ts";
import { EntryLinkContext, type EntryLinkOf } from "#renderer/features/references/entry-link-context.ts";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { useCloseViewer } from "#renderer/features/viewer/use-close-viewer.ts";
import { SeparateCopyButton } from "#renderer/features/worktrees/separate-copy-button.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, returnToDraft } from "./chat-drafts.ts";
import { ChatLayout } from "./chat-layout.tsx";
import { useMarkRead } from "./chat-status.ts";
import { ChatTitle } from "./chat-title.tsx";
import { ChatTray } from "./chat-tray.tsx";
import { ChatViewer } from "./chat-viewer.tsx";
import type { ComposerHandle } from "./composer.tsx";
import { EditComposer } from "./edit-composer.tsx";
import { EditsViewer } from "./edits-viewer.tsx";
import { isInChat } from "./is-in-chat.ts";
import { ModelComposer } from "./model-composer.tsx";
import { PageViewer } from "./pages/page-viewer.tsx";
import { PendingApprovals } from "./pending-approvals.ts";
import { shownServers } from "./processes/chat-processes.ts";
import { Transcript, type TranscriptHandle } from "./transcript.tsx";
import { useChatPanel } from "./use-chat-panel.tsx";
import { useDeleteFromHere } from "./use-delete-from-here.tsx";
import { useMessageEdit } from "./use-message-edit.ts";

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
  const { choice } = useModelChoice(detail.chat);
  const { id, projectId } = detail.chat;
  const copyId = copyIdOf(detail.chat);
  const panel = useChatPanel(detail.chat, shownServers(detail.processes));
  const transcript = useRef<TranscriptHandle>(null);
  const composer = useRef<ComposerHandle>(null);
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
  const focusComposer = () => composer.current?.focus();
  const edit = useMessageEdit(chatId, detail.messages);
  const deletion = useDeleteFromHere(chatId, detail.processes, focusComposer);
  const viewer = { chat: detail.chat, messages: detail.messages, onShow: show, onClose: close };

  return (
    <EntryLinkContext value={linkOf}>
      <MediaPlayer.SharedPositions>
        <PageHeader>
          <ChatTitle chat={detail.chat} />
          {copyId === null ? null : <SeparateCopyButton projectId={copyId} />}
        </PageHeader>
        <ChatLayout panel={panel} onScroll={(distance) => transcript.current?.scrollBy(distance)}>
          {(insetClassName) => (
            <PendingApprovals value={detail.approvals}>
              <Transcript
                chat={detail.chat}
                messages={detail.messages}
                draft={detail.draft}
                queue={detail.queue}
                editedId={edit.message?.id ?? null}
                actionsDisabled={edit.starting || edit.message !== undefined}
                insetClassName={insetClassName}
                footer={
                  <div className="chat-column pb-6">
                    <ChatTray chatId={chatId} approvals={detail.approvals} processes={detail.processes} />
                    {edit.message ? (
                      <EditComposer
                        ref={composer}
                        chat={detail.chat}
                        message={edit.message}
                        processes={detail.processes}
                        onSent={() => transcript.current?.scrollToEnd()}
                      />
                    ) : (
                      <ModelComposer
                        ref={composer}
                        projectId={projectId}
                        chat={detail.chat}
                        draft={chatDraft(chatId)}
                        placeholder="Reply…"
                        prefersSteer={detail.approvals.length > 0}
                        onStop={detail.draft === null ? undefined : () => stop.mutate(chatId)}
                        onSubmit={(prompt, model, steer) => {
                          transcript.current?.scrollToEnd();
                          return send.mutateAsync({ chatId, prompt, model, steer });
                        }}
                      />
                    )}
                  </div>
                }
                onOpen={(opened) => void navigate(openLink(opened))}
                onEditQueued={({ text, imageIds }) => {
                  returnToDraft(chatDraft(chatId), text, imageIds);
                  focusComposer();
                }}
                onStartEdit={edit.start}
                onDeleteFrom={deletion.ask}
                onQuote={choice ? (markdown) => composer.current?.quote(markdown) : undefined}
                ref={transcript}
              />
            </PendingApprovals>
          )}
        </ChatLayout>
        {deletion.dialog}
        {item && !isInChat(item, detail) ? <Navigate {...chatLink(detail.chat)} replace /> : null}
        {item?._tag === "Edits" ? <EditsViewer {...viewer} item={item} /> : null}
        {item?._tag === "Page" ? <PageViewer {...viewer} draft={detail.draft} item={item} /> : null}
        {item?._tag === "File" || item?._tag === "Image" ? (
          <ChatViewer {...viewer} draft={detail.draft} item={item} />
        ) : null}
      </MediaPlayer.SharedPositions>
    </EntryLinkContext>
  );
};
