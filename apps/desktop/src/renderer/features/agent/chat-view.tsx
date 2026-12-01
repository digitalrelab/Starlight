import { findContextFull, findInterrupted, projectBase } from "@starlight/client";
import { MediaPlayer } from "@starlight/media-player";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { type ChatItem, chatItemLink, chatLink } from "#renderer/features/navigation/chat-links.ts";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { useModelChoice } from "#renderer/features/providers/model-choice.ts";
import { EntryLinkContext, type EntryLinkOf } from "#renderer/features/references/entry-link-context.ts";
import { referenceLinks } from "#renderer/features/references/reference-link.tsx";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { useCloseViewer } from "#renderer/features/viewer/use-close-viewer.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, returnToDraft } from "./chat-drafts.ts";
import { ChangesViewer } from "./changes/changes-viewer.tsx";
import { ChatLayout } from "./chat-layout.tsx";
import { useMarkRead } from "./chat-status.ts";
import { ChatTitle } from "./chat-title.tsx";
import { type ChatOffer, ChatTray } from "./chat-tray.tsx";
import { ChatViewer } from "./chat-viewer.tsx";
import type { ComposerHandle } from "./composer.tsx";
import { EditComposer } from "./edit-composer.tsx";
import { EditsViewer } from "./edits-viewer.tsx";
import { isInChat } from "./is-in-chat.ts";
import { ModelComposer } from "./model-composer.tsx";
import { PageViewer } from "./pages/page-viewer.tsx";
import { PendingApprovals } from "./pending-approvals.ts";
import { ChatSubagents } from "./subagents/chat-subagents.ts";
import { SubagentsDot } from "./subagents/subagents-card.tsx";
import { useShownSubagents } from "./subagents/use-shown-subagents.ts";
import { Transcript, type TranscriptHandle } from "./transcript.tsx";
import { useChatPanel } from "./use-chat-panel.tsx";
import { useCompactOffer } from "./use-compact-offer.ts";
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
  const { id, projectId, workingProjectId } = detail.chat;
  const shownSubagents = useShownSubagents(detail.messages, detail.draft);
  const { subagents } = shownSubagents;
  const { render: renderLink } = referenceLinks(projectBase(workingProjectId ?? projectId));
  const [viewport, setViewport] = useState<Element | null>(null);
  const panel = useChatPanel(detail.chat, detail.processes, shownSubagents);
  const transcript = useRef<TranscriptHandle>(null);
  const composer = useRef<ComposerHandle>(null);
  useMarkRead(id);

  const edit = useMessageEdit(chatId, detail.messages);
  const edited = choice ? edit.message : undefined;

  const [dismissedAt, setDismissedAt] = useState<string | null>(null);
  const fullAt = detail.draft === null ? (findContextFull(detail.messages)?.id ?? null) : null;
  const canContinue = detail.draft === null && detail.chat.workingProjectId !== null;
  const interruptedAt = canContinue ? (findInterrupted(detail.messages)?.id ?? null) : null;
  const offersFresh = fullAt !== null && fullAt !== dismissedAt;
  const compaction = useCompactOffer(chatId, detail.context);
  const offersCompact =
    compaction.isDue && !edited && detail.draft === null && fullAt === null && interruptedAt === null;
  const offer: ChatOffer | null = offersFresh ? "fresh" : offersCompact ? "compact" : null;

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
  const deletion = useDeleteFromHere(chatId, detail.processes, focusComposer);
  const viewer = { chat: detail.chat, messages: detail.messages, onShow: show, onClose: close };

  return (
    <EntryLinkContext value={linkOf}>
      <MediaPlayer.SharedPositions>
        <PageHeader>
          <ChatTitle chat={detail.chat} />
        </PageHeader>
        <PendingApprovals value={detail.approvals}>
          <ChatSubagents value={{ subagents, renderLink, viewport }}>
            <ChatLayout
              panel={panel}
              panelDot={<SubagentsDot />}
              onScroll={(distance) => transcript.current?.scrollBy(distance)}
            >
              {(insetClassName) => (
                <Transcript
                  chat={detail.chat}
                  messages={detail.messages}
                  draft={detail.draft}
                  queue={detail.queue}
                  editedId={edited?.id ?? null}
                  actionsDisabled={edit.starting || edited !== undefined}
                  fullAt={fullAt}
                  offersFresh={offersFresh}
                  interruptedAt={interruptedAt}
                  insetClassName={insetClassName}
                  footer={
                    <div className="chat-column pb-6">
                      <div className="relative">
                        <ChatTray
                          chatId={chatId}
                          approvals={detail.approvals}
                          processes={detail.processes}
                          offer={offer}
                          onDismissOffer={offersFresh ? () => setDismissedAt(fullAt) : compaction.dismiss}
                        />
                        {edited ? (
                          <EditComposer
                            ref={composer}
                            chat={detail.chat}
                            message={edited}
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
                              if (offersCompact) compaction.dismiss();
                              transcript.current?.scrollToEnd();
                              return send.mutateAsync({ chatId, prompt, model, steer });
                            }}
                          />
                        )}
                      </div>
                    </div>
                  }
                  onOpen={(opened) => void navigate(openLink(opened))}
                  onEditQueued={({ text, imageIds }) => {
                    returnToDraft(chatDraft(chatId), text, imageIds);
                    focusComposer();
                  }}
                  onStartEdit={choice ? edit.start : undefined}
                  onDeleteFrom={deletion.ask}
                  onQuote={choice ? (markdown) => composer.current?.quote(markdown) : undefined}
                  onViewportChange={setViewport}
                  ref={transcript}
                />
              )}
            </ChatLayout>
          </ChatSubagents>
        </PendingApprovals>
        {deletion.dialog}
        {item && !isInChat(item, detail) ? <Navigate {...chatLink(detail.chat)} replace /> : null}
        {item?._tag === "Edits" ? <EditsViewer {...viewer} item={item} /> : null}
        {item?._tag === "Changes" ? (
          <ChangesViewer chat={detail.chat} item={item} onShow={show} onClose={close} />
        ) : null}
        {item?._tag === "Page" ? <PageViewer {...viewer} draft={detail.draft} item={item} /> : null}
        {item?._tag === "File" || item?._tag === "Image" ? (
          <ChatViewer {...viewer} draft={detail.draft} item={item} />
        ) : null}
      </MediaPlayer.SharedPositions>
    </EntryLinkContext>
  );
};
