import {
  type Chat,
  type ChatMessage,
  type ChatQueue,
  type Draft,
  type FileId,
  imagesIn,
} from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { cn, ScrollArea, ScrollAreaContentObserver } from "@starlight/ui";
import { elementScroll, observeElementRect, useVirtualizer, type Virtualizer } from "@tanstack/react-virtual";
import {
  memo,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ChatItem } from "#renderer/features/navigation/chat-links.ts";
import { referenceGroups } from "#renderer/features/references/mention-group.tsx";
import { referenceLinks } from "#renderer/features/references/reference-link.tsx";
import { RetrySetupButton } from "#renderer/features/worktrees/retry-setup-button.tsx";
import { keepMounted } from "#renderer/lib/keep-mounted.ts";
import { EditedFiles } from "./edited-files.tsx";
import { generatedImages } from "./generated-image.tsx";
import { mediaEmbeds } from "./media-embed.tsx";
import { MessageActions } from "./message-actions.tsx";
import { Message } from "./message.tsx";
import { ProcessEnded } from "./processes/process-ended.tsx";
import { QueuedMessageActions, QueuePaused } from "./queued-message.tsx";
import type { RewindMessage, RewindRequest } from "./rewind-chat.tsx";
import { sentImageLinks, SentImages } from "./sent-image.tsx";
import { SteerStatus } from "./steer-status.tsx";
import type { ReturnedMessage } from "./use-edit-message.ts";
import { TranscriptToggle } from "./use-transcript-panel.ts";

const ESTIMATED_MESSAGE_HEIGHT = 144;
const EDGE_SPACE = 32;
const AT_END_WITHIN_PX = 48;

export interface TranscriptHandle {
  readonly scrollToEnd: () => void;
  readonly scrollBy: (distance: number) => void;
}

type TranscriptMessage = Pick<ChatMessage, "id" | "role" | "parts">;

const spaceAbove = (message: TranscriptMessage, previous: TranscriptMessage | undefined) => {
  if (!previous) return null;
  return message.role === "user" && previous.role === "assistant" ? "pt-chat-turn" : "pt-chat-line";
};

interface RowProps {
  readonly chatId: string;
  readonly projectId: string;
  readonly workingProjectId: string;
  readonly message: TranscriptMessage;
  readonly turnStart: RewindMessage | null;
  readonly rewinding: boolean;
  readonly pending: boolean;
  readonly queued: boolean;
  readonly steering: boolean;
  readonly steered: boolean;
  readonly retryable: boolean;
  readonly onOpen: (item: ChatItem) => void;
  readonly onEdit: (returned: ReturnedMessage) => void;
  readonly onRewind: (request: RewindRequest) => void;
}

const Row = memo(
  ({
    chatId,
    projectId,
    workingProjectId,
    message,
    turnStart,
    rewinding,
    pending,
    queued,
    steering,
    steered,
    retryable,
    onOpen,
    onEdit,
    onRewind,
  }: RowProps) => {
    const openImage = (image: FileId) => onOpen({ _tag: "Image", image });
    const sent = {
      chatId,
      images: message.role === "user" ? imagesIn(message.parts) : [],
      onOpen: openImage,
    };
    const renderSentImage = sentImageLinks(sent);
    const renderReference = referenceLinks(workingProjectId).render;
    const renderLink: RenderLink = (link) => renderSentImage(link) ?? renderReference(link);
    return (
      <>
        <Message
          id={message.id}
          role={message.role}
          parts={message.parts}
          pending={pending}
          queued={queued}
          actions={
            steering || steered ? (
              <SteerStatus received={steered} />
            ) : queued ? (
              <QueuedMessageActions chatId={chatId} message={message} onEdit={onEdit} />
            ) : turnStart ? (
              <MessageActions
                disabled={rewinding}
                onEdit={() => onRewind({ action: "edit", message: turnStart })}
                onDelete={() => onRewind({ action: "delete", message: turnStart })}
              />
            ) : null
          }
          images={sent.images.length > 0 ? <SentImages {...sent} /> : null}
          renderLink={renderLink}
          linkGroups={referenceGroups(workingProjectId)}
          renderEmbed={mediaEmbeds(workingProjectId)}
          renderImage={generatedImages(chatId, projectId, openImage)}
          renderProcessEnded={(part) => <ProcessEnded chatId={chatId} part={part} />}
        />
        {pending ? null : <EditedFiles message={message} onOpen={onOpen} />}
        {retryable ? <RetrySetupButton chatId={chatId} /> : null}
      </>
    );
  },
);

const useHold = (lastId: string | null, idle: boolean) => {
  const [heldAt, setHeldAt] = useState<string | null>();
  const hold = () => {
    if (idle) setHeldAt(lastId);
  };
  return { held: heldAt === lastId, hold };
};

const stayAtEnd = (
  virtualizer: Virtualizer<HTMLDivElement, Element>,
  scrolledFrom: number,
  lostHeight: number,
) => {
  if (!virtualizer.scrollElement || lostHeight <= 0) return;
  const { scrollHeight, clientHeight } = virtualizer.scrollElement;
  const distanceFromEnd = scrollHeight - clientHeight - scrolledFrom - lostHeight;
  if (distanceFromEnd <= AT_END_WITHIN_PX) virtualizer.scrollToEnd();
};

interface Props {
  readonly chat: Chat;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly draft: Draft | null;
  readonly queue: ChatQueue;
  readonly rewinding: boolean;
  readonly insetClassName: string;
  readonly footer: ReactNode;
  readonly onOpen: (item: ChatItem) => void;
  readonly onEdit: (returned: ReturnedMessage) => void;
  readonly onRewind: (request: RewindRequest) => void;
  readonly ref: Ref<TranscriptHandle>;
}

export const Transcript = ({
  chat,
  messages,
  draft,
  queue,
  rewinding,
  insetClassName,
  footer,
  onOpen,
  onEdit,
  onRewind,
  ref,
}: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const scrollTop = useRef(0);
  const recordScrollTop = () => {
    scrollTop.current = viewport.current?.scrollTop ?? 0;
  };
  const sent: ReadonlyArray<TranscriptMessage> = [
    ...messages,
    ...(draft ? [{ id: draft.id, role: "assistant" as const, parts: draft.parts }] : []),
  ];
  const rows = [...sent, ...queue.messages];
  const steeringEnd = sent.length + queue.messages.filter(({ steering }) => steering).length;
  const lastId = sent.at(-1)?.id ?? null;
  const needsSetup = chat.workingProjectId === null && draft === null;
  const { held, hold } = useHold(lastId, draft === null);
  const [lastPlayedId, setLastPlayedId] = useState<string | null>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport.current,
    observeElementRect: (instance, onChange) =>
      observeElementRect(instance, (rect) => {
        const lostHeight = (instance.scrollRect?.height ?? 0) - rect.height;
        onChange(rect);
        stayAtEnd(instance, scrollTop.current, lostHeight);
        recordScrollTop();
      }),
    scrollToFn: (offset, options, instance) => {
      elementScroll(offset, options, instance);
      recordScrollTop();
    },
    getItemKey: (index) => rows[index]?.id ?? index,
    estimateSize: () => ESTIMATED_MESSAGE_HEIGHT,
    paddingStart: EDGE_SPACE,
    paddingEnd: EDGE_SPACE,
    overscan: 4,
    rangeExtractor: keepMounted(rows.findIndex(({ id }) => id === lastPlayedId)),
    anchorTo: held ? "start" : "end",
    followOnAppend: true,
    scrollEndThreshold: AT_END_WITHIN_PX,
  });
  useImperativeHandle(
    ref,
    () => ({
      scrollToEnd: () => virtualizer.scrollToEnd(),
      scrollBy: (distance) => viewport.current?.scrollBy({ top: distance }),
    }),
    [virtualizer],
  );
  useEffect(() => virtualizer.scrollToEnd(), [virtualizer]);

  const followsQueue = useRef(false);
  useLayoutEffect(() => {
    if (followsQueue.current) virtualizer.scrollToEnd();
  }, [lastId, virtualizer]);
  useLayoutEffect(() => {
    followsQueue.current = queue.messages.length > 0 && virtualizer.isAtEnd();
  });

  return (
    <TranscriptToggle value={hold}>
      <ScrollArea
        className="flex-1"
        ref={viewport}
        contentClassName={insetClassName}
        observeContent={false}
        footer={<div className={insetClassName}>{footer}</div>}
        onScroll={recordScrollTop}
      >
        <div className="chat-column">
          <div
            className="relative mx-chat-gutter overflow-y-clip"
            style={{ height: virtualizer.getTotalSize() }}
          >
            <ScrollAreaContentObserver />
            {virtualizer.getVirtualItems().map((row) => {
              const message = rows[row.index];
              if (!message) return null;
              const pending = message.id === draft?.id;
              const queued = row.index >= sent.length;
              const saved = messages[row.index];
              return (
                <div
                  key={row.key}
                  ref={virtualizer.measureElement}
                  data-index={row.index}
                  onPlay={() => setLastPlayedId(message.id)}
                  className={cn(
                    "absolute inset-x-0 top-0 flex flex-col gap-chat-block",
                    spaceAbove(message, rows[row.index - 1]),
                  )}
                  style={{ transform: `translateY(${row.start}px)` }}
                >
                  {queue.paused && row.index === steeringEnd ? <QueuePaused chatId={chat.id} /> : null}
                  <Row
                    chatId={chat.id}
                    projectId={chat.projectId}
                    workingProjectId={chat.workingProjectId ?? chat.projectId}
                    message={message}
                    turnStart={saved?.startsTurn ? saved : null}
                    rewinding={rewinding}
                    pending={pending}
                    queued={queued}
                    steering={queued && row.index < steeringEnd}
                    steered={draft?.steeredIds.includes(message.id) ?? false}
                    retryable={needsSetup && message.id === lastId}
                    onOpen={onOpen}
                    onEdit={onEdit}
                    onRewind={onRewind}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </ScrollArea>
    </TranscriptToggle>
  );
};
