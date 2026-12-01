import { type Chat, type ChatMessage, type Draft, entryKey } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { pagerFor } from "#renderer/features/viewer/pager-for.ts";
import { UNAVAILABLE, useEntryView, viewedLink } from "#renderer/features/viewer/use-entry-view.tsx";
import { usePrefetchEntry } from "#renderer/features/viewer/use-prefetch-entry.ts";
import { ViewerFrame } from "#renderer/features/viewer/viewer-frame.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";
import { type ChatFileItem, chatItemKey, type ChatPicture, useChatPictures } from "./chat-pictures.ts";
import { ChatImageActions } from "./chat-image-actions.tsx";
import { ChatImageStage } from "./chat-image-stage.tsx";
import { CHAT_IMAGE } from "./chat-image.ts";

const usePrefetchPicture = (chatId: string) => {
  const { queries, queryClient } = useStarlight();
  const prefetchEntry = usePrefetchEntry();
  return ({ item, linked }: ChatPicture) => {
    if (item._tag === "Image") {
      void queryClient.fetchQuery(queries.chatFile(chatId, item.image)).then(
        ({ token }) => {
          new Image().src = fileUrl(token);
        },
        () => undefined,
      );
    } else if (linked?.location) {
      prefetchEntry(linked.location.project, linked.location.directory, linked.entry);
    }
  };
};

interface Props {
  readonly chat: Chat;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly draft: Draft | null;
  readonly item: ChatFileItem;
  readonly onShow: (item: ChatFileItem) => void;
  readonly onClose: () => void;
}

export const ChatViewer = ({ chat, messages, draft, item, onShow, onClose }: Props) => {
  const { id: chatId, projectId, workingProjectId, title } = chat;
  const { queries } = useStarlight();
  const pictures = useChatPictures(workingProjectId ?? projectId, messages, draft);
  const positionOf = (key: string) => pictures.findIndex((picture) => chatItemKey(picture.item) === key);
  const opened = useQuery(queries.openedFile(item._tag === "File" ? item.ref : null));
  const unopened = opened.isError ? null : pictures[positionOf(chatItemKey(item))]?.linked;
  const linked = opened.data === undefined ? unopened : opened.data;
  const index = positionOf(linked ? entryKey(linked.entry.ref) : chatItemKey(item));
  const previous = pictures[index - 1];
  const next = index < 0 ? undefined : pictures[index + 1];

  const prefetch = usePrefetchPicture(chatId);
  const prefetchPicture = useEffectEvent((key: string) => {
    const picture = pictures[positionOf(key)];
    if (picture) prefetch(picture);
  });
  const nextKey = next && chatItemKey(next.item);
  const previousKey = previous && chatItemKey(previous.item);
  useEffect(() => {
    if (nextKey) prefetchPicture(nextKey);
    if (previousKey) prefetchPicture(previousKey);
  }, [nextKey, previousKey]);

  const entryView = useEntryView(viewedLink(linked));
  const fileView = entryView ?? (linked === undefined ? null : UNAVAILABLE);
  const view =
    item._tag === "Image"
      ? {
          title: CHAT_IMAGE,
          actions: <ChatImageActions size="md" chatId={chatId} projectId={projectId} imageId={item.image} />,
          children: <ChatImageStage key={item.image} chatId={chatId} imageId={item.image} />,
        }
      : fileView;

  return (
    <ViewerFrame
      backTo={title}
      pager={index < 0 ? null : pagerFor(pictures, index, (picture) => onShow(picture.item))}
      onClose={onClose}
      {...view}
    />
  );
};
