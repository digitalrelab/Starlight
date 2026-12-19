import { findContextFull, findInterrupted, isSteerable, projectBase } from "@starlight/client";
import { MediaPlayer } from "@starlight/media-player";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import {
  useCloseItem,
  useOpenedItem,
  useOpenItem,
  useShowItem,
} from "#renderer/features/navigation/use-opened.ts";
import { useModelChoice } from "#renderer/features/providers/model-choice.ts";
import { referenceLinks } from "#renderer/features/references/reference-link.tsx";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft } from "./chat-drafts.ts";
import { ChangesViewer } from "./changes/changes-viewer.tsx";
import { ChatLayout } from "./chat-layout.tsx";
import { ChatTitle } from "./chat-title.tsx";
import { asksForSecrets, type ChatOffer, ChatTray } from "./chat-tray.tsx";
import { ChatViewer } from "./chat-viewer.tsx";
import { trayFrame } from "./composer-tray.tsx";
import type { ComposerHandle } from "./composer.tsx";
import { EditComposer } from "./edit-composer.tsx";
import { EditsViewer } from "./edits-viewer.tsx";
import { isInChat } from "./is-in-chat.ts";
import { ModelComposer } from "./model-composer.tsx";
import { PageViewer } from "./pages/page-viewer.tsx";
import { PendingApprovals } from "./pending-approvals.ts";
import { AnswerBox } from "./questions/answer-box.tsx";
import { useAsking } from "./questions/use-asking.ts";
import { ChatSubagents } from "./subagents/chat-subagents.ts";
import { SubagentsDot } from "./subagents/subagents-card.tsx";
import { useShownSubagents } from "./subagents/use-shown-subagents.ts";
import { ThinkingSince } from "./thinking-since.ts";
import { Transcript, type TranscriptHandle } from "./transcript.tsx";
import { useChatPanel } from "./use-chat-panel.tsx";
import { useCompactOffer } from "./use-compact-offer.ts";
import { useDeleteFromHere } from "./use-delete-from-here.tsx";
import { useMarkRead } from "./use-mark-read.ts";
import { useMessageEdit } from "./use-message-edit.ts";
import { useQueuedEdit } from "./use-queued-edit.ts";
import { useSuggestion } from "./use-suggestion.ts";

interface Props {
  readonly chatId: string;
}

export const ChatView = ({ chatId }: Props) => {
  const { queries, mutations, subscriptions } = useStarlight();
  useEffect(() => subscriptions.chat(chatId), [subscriptions, chatId]);
  const { data: detail, isFetchedAfterMount } = useSuspenseQuery(queries.chat(chatId));
  const send = useMutation(mutations.sendMessage());
  const stop = useMutation({ ...mutations.stopReply(), meta: { failure: "Couldn’t stop the reply" } });
  const { choice } = useModelChoice(detail.chat);
  const { id, projectId, workingProjectId } = detail.chat;
  const shownSubagents = useShownSubagents(detail.messages, detail.draft);
  const { subagents } = shownSubagents;
  const { render: renderLink } = referenceLinks(projectBase(workingProjectId ?? projectId));
  const [viewport, setViewport] = useState<Element | null>(null);
  const { panel, isRepositoryFetching } = useChatPanel(detail.chat, detail.processes, shownSubagents);
  const transcript = useRef<TranscriptHandle>(null);
  const composer = useRef<ComposerHandle>(null);
  useMarkRead(id);

  const edit = useMessageEdit(chatId, detail.messages);
  const edited = choice ? edit.message : undefined;
  const pendingQuestions = useAsking(chatId, detail.approvals);
  const asking = edited ? undefined : pendingQuestions;
  const stopReply = () => stop.mutate(chatId);

  const [dismissedAt, setDismissedAt] = useState<string | null>(null);
  const fullAt = detail.draft === null ? (findContextFull(detail.messages)?.id ?? null) : null;
  const canContinue = detail.draft === null && detail.chat.workingProjectId !== null;
  const interruptedAt = canContinue ? (findInterrupted(detail.messages)?.id ?? null) : null;
  const offersFresh = fullAt !== null && fullAt !== dismissedAt;
  const compaction = useCompactOffer(chatId, detail.context);
  const canCompact = detail.draft === null && fullAt === null && interruptedAt === null;
  const dueOffer: ChatOffer | null = offersFresh ? { kind: "fresh" } : canCompact ? compaction.offer : null;
  const offer = edited ? null : dueOffer;

  const { suggestion, dismiss: dismissSuggestion } = useSuggestion(detail);

  const item = useOpenedItem();
  const open = useOpenItem();
  const show = useShowItem();
  const close = useCloseItem();
  const focusComposer = () => composer.current?.focus();
  const deletion = useDeleteFromHere(detail, focusComposer);
  const queuedEdit = useQueuedEdit(chatId, detail.queue.messages, focusComposer);
  const viewer = { chat: detail.chat, messages: detail.messages, onShow: show, onClose: close };

  return (
    <MediaPlayer.SharedPositions>
      <PageHeader>
        <ChatTitle chat={detail.chat} />
      </PageHeader>
      <PendingApprovals value={detail.approvals}>
        <ThinkingSince value={detail.draft?.thinkingSince ?? null}>
          <ChatSubagents value={{ subagents, renderLink, viewport }}>
            <ChatLayout
              panel={panel}
              panelSettled={isFetchedAfterMount && !isRepositoryFetching}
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
                      <div className={trayFrame(asksForSecrets(detail.approvals))}>
                        <ChatTray
                          chatId={chatId}
                          approvals={detail.approvals}
                          asking={asking}
                          processes={detail.processes}
                          offer={offer}
                          edited={edited}
                          onDismissOffer={offersFresh ? () => setDismissedAt(fullAt) : compaction.dismiss}
                        />
                        {edited ? (
                          <EditComposer
                            ref={composer}
                            chat={detail.chat}
                            message={edited}
                            onSent={() => transcript.current?.scrollToEnd()}
                          />
                        ) : asking?.open ? (
                          <AnswerBox asking={asking} onStop={stopReply} />
                        ) : (
                          <ModelComposer
                            ref={composer}
                            projectId={projectId}
                            chat={detail.chat}
                            draft={chatDraft(chatId)}
                            placeholder="Reply…"
                            suggestion={suggestion}
                            onDismissSuggestion={dismissSuggestion}
                            prefersSteer={detail.approvals.length > 0}
                            canSteer={isSteerable(detail.draft)}
                            onStop={detail.draft === null ? undefined : stopReply}
                            onEditPrevious={queuedEdit.editLast}
                            onSubmit={(prompt, model, steer) => {
                              if (offer?.kind === "compact") compaction.dismiss();
                              dismissSuggestion();
                              transcript.current?.scrollToEnd();
                              return send.mutateAsync({ chatId, prompt, model, steer });
                            }}
                          />
                        )}
                      </div>
                    </div>
                  }
                  onOpen={open}
                  onEditQueued={queuedEdit.edit}
                  onStartEdit={choice ? edit.start : undefined}
                  onDeleteFrom={deletion.ask}
                  onQuote={choice ? (markdown) => composer.current?.quote(markdown) : undefined}
                  onViewportChange={setViewport}
                  ref={transcript}
                />
              )}
            </ChatLayout>
          </ChatSubagents>
        </ThinkingSince>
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
  );
};
