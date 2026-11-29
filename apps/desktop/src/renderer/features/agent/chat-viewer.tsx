import { FolderOpenIcon } from "@hugeicons-pro/core-stroke-rounded";
import {
  type Chat,
  type ChatMessage,
  type Draft,
  type EntryLocation,
  entryKey,
  type EntryRef,
  type LinkedEntry,
} from "@starlight/client";
import { IconButton } from "@starlight/ui";
import { useQueries } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";
import { type ChatItem, chatItemKey } from "#renderer/features/navigation/chat-links.ts";
import { revealLink } from "#renderer/features/navigation/entry-links.ts";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useProjectEntries } from "#renderer/features/projects/use-project-entries.ts";
import { entryView } from "#renderer/features/viewer/entry-view.tsx";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { usePrefetchEntry } from "#renderer/features/viewer/use-prefetch-entry.ts";
import { ViewerFrame } from "#renderer/features/viewer/viewer-frame.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";
import { type ChatPicture, useChatPictures } from "./chat-pictures.ts";
import { GENERATED_IMAGE, ImageActions, ImageStage } from "./generated-image.tsx";

interface RevealProps {
  readonly file: EntryRef;
  readonly location: EntryLocation;
}

const RevealButton = ({ file, location }: RevealProps) => (
  <IconButton
    label="Show in Folder"
    icon={FolderOpenIcon}
    render={<Link {...revealLink(file, location)} />}
  />
);

const fileView = (linked: LinkedEntry | null | undefined) => {
  if (linked === undefined) return { title: null, children: null };
  const folder = linked?.trail.at(-1);
  if (!linked?.location || !folder) {
    return { title: null, children: <Notice kind="other">This file isn’t available</Notice> };
  }
  const { entry, location, token } = linked;
  const view = entryView({ projectId: location.project, folder, entry, token });
  return {
    ...view,
    actions: (
      <>
        <RevealButton file={entry.ref} location={location} />
        {view.actions}
      </>
    ),
  };
};

const useLinkedFile = (file: EntryRef | null) => {
  const { queries } = useStarlight();
  const [linked] = useQueries({
    queries: (file ? [file] : []).map((ref) =>
      queries.linkedEntry({ _tag: "File", ref }, { _tag: "Entry", ref }),
    ),
  });
  return linked?.data;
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
  readonly item: ChatItem;
  readonly onShow: (item: ChatItem) => void;
  readonly onClose: () => void;
}

export const ChatViewer = ({ chat, messages, draft, item, onShow, onClose }: Props) => {
  const { id: chatId, projectId, title } = chat;
  const pictures = useChatPictures(projectId, messages, draft);
  const positionOf = (key: string) => pictures.findIndex((picture) => chatItemKey(picture.item) === key);
  const file = useLinkedFile(item._tag === "File" ? item.ref : null);
  const linked = file === undefined ? pictures[positionOf(chatItemKey(item))]?.linked : file;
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
  const currentProject = useCurrentProject()?.id ?? null;
  useProjectEntries(viewedProject === projectId || viewedProject === currentProject ? null : viewedProject);

  const view =
    item._tag === "Image"
      ? {
          title: GENERATED_IMAGE,
          actions: <ImageActions chatId={chatId} projectId={projectId} image={item.image} />,
          children: <ImageStage key={item.image} chatId={chatId} image={item.image} />,
        }
      : fileView(linked);

  return (
    <ViewerFrame
      name={title}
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
