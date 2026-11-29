import { chatReference } from "@starlight/client";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { type ChatItem, chatItemLink, chatLink } from "#renderer/features/navigation/chat-links.ts";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { EntryLinkContext, type EntryLinkOf } from "#renderer/features/references/entry-link-context.ts";
import { RepositoryPicker } from "#renderer/features/repositories/repository-picker.tsx";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { projectName } from "#renderer/features/projects/project-name.ts";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useProjectEntries } from "#renderer/features/projects/use-project-entries.ts";
import { useCloseViewer } from "#renderer/features/viewer/use-close-viewer.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useSetAccess } from "./access.ts";
import { AccessPicker } from "./access-picker.tsx";
import { ApprovalCard } from "./approval-card.tsx";
import { chatDraft } from "./chat-drafts.ts";
import { ChatPanel } from "./chat-panel.tsx";
import { useMarkRead } from "./chat-status.ts";
import { ChatViewer } from "./chat-viewer.tsx";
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
  const setRepositories = useMutation({
    ...mutations.setChatRepositories(chatId),
    meta: { failure: "Couldn’t change the repositories" },
  });
  const setAccess = useSetAccess(chatId);
  const { repositories } = detail;
  const [approval, ...otherApprovals] = detail.approvals;
  const { id, projectId, title } = detail.chat;
  const transcript = useRef<TranscriptHandle>(null);
  useMarkRead(id);
  const currentProjectId = useCurrentProject()?.id ?? null;
  useProjectEntries(projectId === currentProjectId ? null : projectId);
  const { data: projects } = useSuspenseQuery(queries.projects());

  const navigate = useNavigate();
  const openLink = (opened: ChatItem) => ({
    ...chatItemLink(id, opened),
    state: { closesToPrevious: true },
  });
  const linkOf: EntryLinkOf = (located) =>
    located.location && located.entry.kind === "file"
      ? openLink({ _tag: "File", ref: located.entry.ref })
      : entryLink(located);
  const show = (shown: ChatItem) => void navigate({ ...chatItemLink(id, shown), replace: true, state: true });
  const close = useCloseViewer(() => void navigate({ ...chatLink({ id }), replace: true }));

  return (
    <EntryLinkContext value={linkOf}>
      <PageHeader>
        <span className="truncate font-medium">{title}</span>
        {projectId === currentProjectId ? null : (
          <span className="ml-2 shrink-0 text-subtle">{projectName(projects, projectId)}</span>
        )}
        {projectId === null ? null : (
          <FavoriteButton projectId={projectId} target={chatReference(id)} name={title} className="ml-1.5" />
        )}
      </PageHeader>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <Transcript
            chatId={id}
            messages={detail.messages}
            draft={detail.draft}
            projectId={projectId}
            onOpenImage={(image) => void navigate(openLink({ _tag: "Image", image }))}
            ref={transcript}
            className="mx-auto w-full max-w-2xl px-6"
          />
          <div className="mx-auto w-full max-w-2xl px-6 pb-6">
            {approval ? (
              <ApprovalCard
                key={approval.id}
                chatId={chatId}
                approval={approval}
                others={otherApprovals.length}
              />
            ) : null}
            <ModelComposer
              projectId={projectId}
              chat={detail.chat}
              draft={chatDraft(chatId)}
              placeholder="Reply…"
              context={
                projectId === null ? null : (
                  <>
                    <AccessPicker value={detail.chat.access} onChange={setAccess.mutate} />
                    <RepositoryPicker
                      projectId={projectId}
                      value={repositories}
                      onChange={setRepositories.mutate}
                    />
                  </>
                )
              }
              onStop={detail.draft === null ? undefined : () => stop.mutate(chatId)}
              onSubmit={(text, model) => {
                transcript.current?.scrollToEnd();
                return send.mutateAsync({ chatId, text, model });
              }}
            />
          </div>
        </div>
        {projectId !== null && repositories.length > 0 ? (
          <ChatPanel projectId={projectId} repositories={repositories} />
        ) : null}
      </div>
      {item ? (
        <ChatViewer
          chat={detail.chat}
          messages={detail.messages}
          draft={detail.draft}
          item={item}
          onShow={show}
          onClose={close}
        />
      ) : null}
    </EntryLinkContext>
  );
};
