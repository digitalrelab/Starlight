import { type Chat, type ChatMessage, type Draft, entryKey, type LinkedEntry } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { chatItemKey, type ChatFileItem } from "#renderer/features/navigation/chat-links.ts";
import { useProjectEntries } from "#renderer/features/projects/use-project-entries.ts";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { useEntryView } from "#renderer/features/viewer/use-entry-view.tsx";
import { usePrefetchEntry } from "#renderer/features/viewer/use-prefetch-entry.ts";
import { ViewerFrame } from "#renderer/features/viewer/viewer-frame.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";
import { type ChatPicture, useChatPictures } from "./chat-pictures.ts";
import { ChatImageActions } from "./chat-image-actions.tsx";
import { ChatImageStage } from "./chat-image-stage.tsx";
import { CHAT_IMAGE } from "./chat-image.ts";
import { RevealButton } from "./reveal-button.tsx";

const useFileView = (linked: LinkedEntry | null | undefined) => {
  const location = linked?.location;
  const view = useEntryView(location ? { ...linked, projectId: location.project } : null);
  if (linked === undefined) return undefined;
  if (!location || !view) return { children: <Notice kind="other">This file isn’t available</Notice> };
  if (!linked.browsable) return { ...view, actions: null, menu: null };
  return {
    ...view,
    actions: (
      <>
        <RevealButton file={linked.entry.ref} location={location} />
        {view.actions}
      </>
    ),
  };
};

const usePrefetchPicture = (chatId: string) => {
  const { queries, queryClient } = useStarlight();
  const prefetchEntry = usePrefetchEntry();
  return ({ item, linked }: ChatPicture) => {
    if (item._tag === "Image") {
      void queryClient.fetchQuery(queries.chatImage(chatId, item.image)).then(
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

  const viewedProject = linked?.location?.project ?? null;
  useProjectEntries(viewedProject === projectId ? null : viewedProject);

  const fileView = useFileView(linked);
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
      pager={
        index >= 0 && pictures.length > 1
          ? {
              onPrevious: previous && (() => onShow(previous.item)),
              onNext: next && (() => onShow(next.item)),
            }
          : null
      }
      onClose={onClose}
      {...view}
    />
  );
};
