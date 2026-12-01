import { findContextFull, findInterrupted, projectBase } from "@starlight/client";
import { MediaPlayer } from "@starlight/media-player";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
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
import { chatDraft, returnToDraft } from "./chat-drafts.ts";
import { ChangesViewer } from "./changes/changes-viewer.tsx";
import { ChatLayout } from "./chat-layout.tsx";
import { useMarkRead } from "./chat-status.ts";
import { ChatTitle } from "./chat-title.tsx";
import { ChatTray } from "./chat-tray.tsx";
import { ChatViewer } from "./chat-viewer.tsx";
import type { ComposerHandle } from "./composer.tsx";
import { EditsViewer } from "./edits-viewer.tsx";
import { ModelComposer } from "./model-composer.tsx";
import { PageViewer } from "./pages/page-viewer.tsx";
import { PendingApprovals } from "./pending-approvals.ts";
import { ChatSubagents } from "./subagents/chat-subagents.ts";
import { SubagentsDot } from "./subagents/subagents-card.tsx";
import { useShownSubagents } from "./subagents/use-shown-subagents.ts";
import { Transcript, type TranscriptHandle } from "./transcript.tsx";
import { useChatPanel } from "./use-chat-panel.tsx";

interface Props {
  readonly chatId: string;
}

export const ChatView = ({ chatId }: Props) => {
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

  const [dismissedAt, setDismissedAt] = useState<string | null>(null);
  const fullAt = detail.draft === null ? (findContextFull(detail.messages)?.id ?? null) : null;
  const canContinue = detail.draft === null && detail.chat.workingProjectId !== null;
  const interruptedAt = canContinue ? (findInterrupted(detail.messages)?.id ?? null) : null;
  const freshOffer = fullAt === dismissedAt ? null : fullAt;

  const item = useOpenedItem();
  const open = useOpenItem();
  const show = useShowItem();
  const close = useCloseItem();
  const viewer = { chat: detail.chat, messages: detail.messages, onShow: show, onClose: close };

  return (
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
                fullAt={fullAt}
                offersFresh={freshOffer !== null}
                interruptedAt={interruptedAt}
                insetClassName={insetClassName}
                footer={
                  <div className="chat-column pb-6">
                    <ModelComposer
                      ref={composer}
                      projectId={projectId}
                      chat={detail.chat}
                      draft={chatDraft(chatId)}
                      placeholder="Reply…"
                      prefersSteer={detail.approvals.length > 0}
                      tray={
                        <ChatTray
                          chatId={chatId}
                          approvals={detail.approvals}
                          processes={detail.processes}
                          freshOffer={freshOffer}
                          onDismissFresh={() => setDismissedAt(fullAt)}
                        />
                      }
                      onStop={detail.draft === null ? undefined : () => stop.mutate(chatId)}
                      onSubmit={(prompt, model, steer) => {
                        transcript.current?.scrollToEnd();
                        return send.mutateAsync({ chatId, prompt, model, steer });
                      }}
                    />
                  </div>
                }
                onOpen={open}
                onEdit={({ text, imageIds }) => {
                  returnToDraft(chatDraft(chatId), text, imageIds);
                  composer.current?.focus();
                }}
                onQuote={choice ? (markdown) => composer.current?.quote(markdown) : undefined}
                onViewportChange={setViewport}
                ref={transcript}
              />
            )}
          </ChatLayout>
        </ChatSubagents>
      </PendingApprovals>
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
