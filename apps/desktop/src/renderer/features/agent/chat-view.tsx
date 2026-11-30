import { copyIdOf } from "@starlight/client";
import { MediaPlayer } from "@starlight/media-player";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { type ChatItem, chatItemLink, chatLink } from "#renderer/features/navigation/chat-links.ts";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { EntryLinkContext, type EntryLinkOf } from "#renderer/features/references/entry-link-context.ts";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { useCloseViewer } from "#renderer/features/viewer/use-close-viewer.ts";
import { SeparateCopyButton } from "#renderer/features/worktrees/separate-copy-button.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { ApprovalTray } from "./approvals/approval-tray.tsx";
import { chatDraft, returnToDraft } from "./chat-drafts.ts";
import { ChatLayout } from "./chat-layout.tsx";
import { useMarkRead } from "./chat-status.ts";
import { ChatTitle } from "./chat-title.tsx";
import { ChatViewer } from "./chat-viewer.tsx";
import type { ComposerHandle } from "./composer.tsx";
import { EditsViewer } from "./edits-viewer.tsx";
import { ModelComposer } from "./model-composer.tsx";
import { PendingApprovals } from "./pending-approvals.ts";
import { ChatProcesses, runningTasks, shownServers } from "./processes/chat-processes.ts";
import { RunningTasks } from "./processes/running-tasks.tsx";
import { Transcript, type TranscriptHandle } from "./transcript.tsx";
import { useChatPanel } from "./use-chat-panel.tsx";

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
              <ChatProcesses value={detail.processes}>
                <Transcript
                  chat={detail.chat}
                  messages={detail.messages}
                  draft={detail.draft}
                  queue={detail.queue}
                  coveredHeight={trayHeight}
                  insetClassName={insetClassName}
                  footer={
                    <div className="chat-column pb-6">
                      <RunningTasks chatId={chatId} tasks={runningTasks(detail.processes)} />
                      <div className="relative">
                        <ApprovalTray
                          chatId={chatId}
                          approvals={detail.approvals}
                          onHeightChange={setTrayHeight}
                        />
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
                      </div>
                    </div>
                  }
                  onOpen={(opened) => void navigate(openLink(opened))}
                  onEdit={({ text, imageIds }) => {
                    returnToDraft(chatDraft(chatId), text, imageIds);
                    composer.current?.focus();
                  }}
                  ref={transcript}
                />
              </ChatProcesses>
            </PendingApprovals>
          )}
        </ChatLayout>
        {item?._tag === "Edits" ? <EditsViewer {...viewer} item={item} /> : null}
        {item && item._tag !== "Edits" ? <ChatViewer {...viewer} draft={detail.draft} item={item} /> : null}
      </MediaPlayer.SharedPositions>
    </EntryLinkContext>
  );
};
