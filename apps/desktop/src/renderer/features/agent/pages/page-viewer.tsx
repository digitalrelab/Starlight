import type { Chat, ChatMessage, Draft, PagePart } from "@starlight/client";
import type { ChatPageItem } from "#renderer/features/navigation/opened-item.ts";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { ViewerFrame } from "#renderer/features/viewer/viewer-frame.tsx";
import { SaveToProjectButton } from "#renderer/features/agent/save-to-project-button.tsx";
import { PageSlot } from "./page-slot.tsx";
import { PAGE_UNAVAILABLE, usePageSlot } from "./use-page-slot.ts";

interface Props {
  readonly chat: Chat;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly draft: Draft | null;
  readonly item: ChatPageItem;
  readonly onClose: () => void;
}

export const PageViewer = ({ chat, messages, draft, item, onClose }: Props) => {
  const page = [...messages, ...(draft ? [draft] : [])]
    .flatMap(({ parts }) => parts)
    .find((part): part is PagePart => part._tag === "Page" && part.id === item.pageId);
  const { ref, unavailable } = usePageSlot(chat.id, page, { expanded: true, onEscape: onClose });
  const ready =
    page?.state._tag === "Ready" && !unavailable ? { title: page.title, file: page.state.file } : undefined;

  return (
    <ViewerFrame
      backTo={chat.title}
      title={page ? <span className="truncate">{page.title}</span> : null}
      actions={
        ready ? (
          <SaveToProjectButton
            chatId={chat.id}
            projectId={chat.projectId}
            file={ready.file}
            kind="page"
            name={ready.title}
          />
        ) : null
      }
      pager={null}
      onClose={onClose}
    >
      {ready ? (
        <PageSlot ref={ref} className="absolute inset-4 rounded-md" />
      ) : (
        <Notice kind="other">{PAGE_UNAVAILABLE}</Notice>
      )}
    </ViewerFrame>
  );
};
