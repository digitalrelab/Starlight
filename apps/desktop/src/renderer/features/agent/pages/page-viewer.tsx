import { type Chat, type ChatMessage, type Draft, shownPageOf } from "@starlight/client";
import type { ChatPageItem } from "#renderer/features/navigation/chat-links.ts";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { ViewerFrame } from "#renderer/features/viewer/viewer-frame.tsx";
import { PageSlot } from "./page-slot.tsx";
import { ReloadPageButton } from "./reload-page-button.tsx";
import { usePageSlot } from "./use-page-slot.ts";

interface Props {
  readonly chat: Chat;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly draft: Draft | null;
  readonly item: ChatPageItem;
  readonly onClose: () => void;
}

export const PageViewer = ({ chat, messages, draft, item, onClose }: Props) => {
  const page = [...messages, ...(draft ? [draft] : [])]
    .flatMap(({ parts }) => parts.map(shownPageOf))
    .find((shown) => shown?.id === item.pageId);
  const { ref, unavailable } = usePageSlot(chat.id, page, { onEscape: onClose });
  const available = unavailable ? undefined : page;

  return (
    <ViewerFrame
      backTo={chat.title}
      title={page ? <span className="truncate">{page.title}</span> : null}
      actions={available ? <ReloadPageButton pageId={available.id} /> : null}
      pager={null}
      onClose={onClose}
    >
      {available ? (
        <PageSlot ref={ref} className="absolute inset-4 rounded-md" />
      ) : (
        <Notice kind="other">This page isn’t available</Notice>
      )}
    </ViewerFrame>
  );
};
