import {
  type Chat,
  type ChatMessage,
  type ChatQueue,
  type Draft,
  type FileId,
  type StoredImage,
  imagesIn,
  isSteerable,
  projectBase,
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
import type { OpenedItem } from "#renderer/features/navigation/opened-item.ts";
import { referenceGroups } from "#renderer/features/references/mention-group.tsx";
import { referenceLinks } from "#renderer/features/references/reference-link.tsx";
import { RetrySetupButton } from "#renderer/features/worktrees/retry-setup-button.tsx";
import { keepMounted } from "#renderer/lib/keep-mounted.ts";
import { ChatFind } from "./chat-find.tsx";
import { ContinueFreshButton } from "./continue-fresh-button.tsx";
import { ContinueReplyButton } from "./continue-reply-button.tsx";
import { CopyMessageButton } from "./copy-message-button.tsx";
import { EditActions } from "./edit-actions.tsx";
import { EditedFiles } from "./edited-files.tsx";
import { generatedImages } from "./generated-image.tsx";
import { mediaEmbeds } from "./media-embed.tsx";
import { MessageActions } from "./message-actions.tsx";
import { hasContent } from "./message-content.ts";
import { MessageTime, TimeBreak } from "./message-times.tsx";
import { Message } from "./message.tsx";
import { pageCards } from "./pages/page-card.tsx";
import { GeneratedMedia } from "./generations/generated-media.tsx";
import { ProcessEnded } from "./processes/process-ended.tsx";
import { QueuedMessageActions, QueuePaused } from "./queued-message.tsx";
import { SelectionBar } from "./selection-bar.tsx";
import { sentImageLinks, SentImages } from "./sent-image.tsx";
import { SteerStatus } from "./steer-status.tsx";
import { isAfterBreak, startOf } from "./time-breaks.ts";
import { DELETE_FROM_HERE } from "./use-delete-from-here.tsx";
import { useSelectedRows } from "./use-selected-rows.ts";
import { TranscriptToggle } from "./use-transcript-panel.ts";

const ESTIMATED_MESSAGE_HEIGHT = 144;
const START_SPACE = 32;
const END_SPACE = 64;
const NO_IMAGES: ReadonlyArray<StoredImage> = [];
const AT_END_WITHIN_PX = 48;

export interface TranscriptHandle {
  readonly scrollToEnd: () => void;
  readonly scrollBy: (distance: number) => void;
}

type TranscriptMessage = Pick<ChatMessage, "id" | "role" | "parts">;

const spaceAbove = (
  message: TranscriptMessage,
  previous: TranscriptMessage | undefined,
  followsBreak: boolean,
) => {
  if (!previous) return null;
  const startsSection = followsBreak || (message.role === "user" && previous.role === "assistant");
  return startsSection ? "pt-chat-turn" : "pt-chat-line";
};

interface RowProps {
  readonly chatId: string;
  readonly projectId: string;
  readonly workingProjectId: string;
  readonly message: TranscriptMessage;
  readonly saved: ChatMessage | undefined;
  readonly actionsDisabled: boolean;
  readonly pending: boolean;
  readonly queued: boolean;
  readonly steering: boolean;
  readonly steered: boolean;
  readonly canSteer: boolean;
  readonly retryable: boolean;
  readonly continuesFresh: boolean;
  readonly interrupted: boolean;
  readonly onOpen: (item: OpenedItem) => void;
  readonly onEditQueued: (messageId: string) => void;
  readonly onStartEdit: ((message: ChatMessage) => void) | undefined;
  readonly onDeleteFrom: (message: ChatMessage) => void;
}

const Row = memo(
  ({
    chatId,
    projectId,
    workingProjectId,
    message,
    saved,
    actionsDisabled,
    pending,
    queued,
    steering,
    steered,
    canSteer,
    retryable,
    continuesFresh,
    interrupted,
    onOpen,
    onEditQueued,
    onStartEdit,
    onDeleteFrom,
  }: RowProps) => {
    const turnStart = saved?.startsTurn ? saved : null;
    const isFromUser = message.role === "user";
    const copyable = hasContent(message.parts);
    const time = saved ? <MessageTime createdAt={saved.createdAt} turnTiming={saved.turnTiming} /> : null;
    const openImage = (image: FileId) => onOpen({ _tag: "Image", image });
    const sent = {
      chatId,
      projectId,
      images: isFromUser ? imagesIn(message.parts) : NO_IMAGES,
      onOpen: openImage,
    };
    const renderSentImage = sentImageLinks(sent);
    const linkBase = projectBase(workingProjectId);
    const renderReference = referenceLinks(linkBase).render;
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
            queued && !steering ? (
              <QueuedMessageActions
                chatId={chatId}
                messageId={message.id}
                canSteer={canSteer}
                onEdit={() => onEditQueued(message.id)}
              />
            ) : pending || copyable || saved?.turnTiming ? (
              <div className="relative flex">
                {steering || steered ? <SteerStatus received={steered} /> : null}
                <MessageActions>
                  {isFromUser ? time : null}
                  {saved && copyable ? <CopyMessageButton chatId={chatId} message={saved} /> : null}
                  {turnStart ? (
                    <EditActions
                      disabled={actionsDisabled}
                      deleteLabel={DELETE_FROM_HERE}
                      onEdit={onStartEdit && (() => onStartEdit(turnStart))}
                      onDelete={() => onDeleteFrom(turnStart)}
                    />
                  ) : null}
                  {isFromUser ? null : time}
                </MessageActions>
              </div>
            ) : null
          }
          images={sent.images.length > 0 ? <SentImages {...sent} /> : null}
          renderLink={renderLink}
          linkGroups={referenceGroups(linkBase)}
          renderEmbed={mediaEmbeds(workingProjectId)}
          renderImage={generatedImages(chatId, projectId, openImage)}
          renderPage={pageCards(chatId, projectId, (pageId) => onOpen({ _tag: "Page", pageId }))}
          continueAction={interrupted ? <ContinueReplyButton chatId={chatId} /> : null}
          renderProcessEnded={(part) => <ProcessEnded chatId={chatId} part={part} />}
          renderGeneration={(part) => (
            <GeneratedMedia
              chatId={chatId}
              projectId={projectId}
              part={part}
              renderImage={generatedImages(chatId, projectId, openImage)}
            />
          )}
        />
        {pending ? null : <EditedFiles message={message} onOpen={onOpen} />}
        {retryable ? <RetrySetupButton chatId={chatId} /> : null}
        {continuesFresh ? (
          <ContinueFreshButton chatId={chatId} className="self-start">
            Continue with fresh context
          </ContinueFreshButton>
        ) : null}
      </>
    );
  },
);

const useRowKeys = (
  messages: ReadonlyArray<ChatMessage>,
  draftId: string | undefined,
  queued: ChatQueue["messages"],
) => {
  "use memo";
  const keys = messages.map(({ id }) => id);
  if (draftId !== undefined) keys.push(draftId);
  for (const { id } of queued) keys.push(id);
  return { keys, getItemKey: (index: number) => keys[index] ?? index };
};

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
  readonly editedId: string | null;
  readonly actionsDisabled: boolean;
  readonly fullAt: string | null;
  readonly offersFresh: boolean;
  readonly interruptedAt: string | null;
  readonly insetClassName: string;
  readonly footer: ReactNode;
  readonly onOpen: (item: OpenedItem) => void;
  readonly onEditQueued: (messageId: string) => void;
  readonly onStartEdit: ((message: ChatMessage) => void) | undefined;
  readonly onDeleteFrom: (message: ChatMessage) => void;
  readonly onQuote: ((markdown: string) => void) | undefined;
  readonly onViewportChange: (viewport: Element | null) => void;
  readonly ref: Ref<TranscriptHandle>;
}

export const Transcript = ({
  chat,
  messages,
  draft,
  queue,
  editedId,
  actionsDisabled,
  fullAt,
  offersFresh,
  interruptedAt,
  insetClassName,
  footer,
  onOpen,
  onEditQueued,
  onStartEdit,
  onDeleteFrom,
  onQuote,
  onViewportChange,
  ref,
}: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const scrollTop = useRef(0);
  const recordScrollTop = () => {
    scrollTop.current = viewport.current?.scrollTop ?? 0;
  };
  const { keys, getItemKey } = useRowKeys(messages, draft?.id, queue.messages);
  const sentCount = keys.length - queue.messages.length;
  const messageAt = (index: number): TranscriptMessage | undefined => {
    if (index < messages.length) return messages[index];
    if (draft && index === messages.length) return { id: draft.id, role: "assistant", parts: draft.parts };
    return queue.messages[index - sentCount];
  };
  const canSteer = isSteerable(draft);
  const steeringEnd = sentCount + queue.messages.filter(({ steering }) => steering).length;
  const lastId = keys[sentCount - 1] ?? null;
  const needsSetup = chat.workingProjectId === null && draft === null;
  const { held, hold } = useHold(lastId, draft === null);
  const [finding, setFinding] = useState(false);
  const [lastPlayedId, setLastPlayedId] = useState<string | null>(null);
  const selectedRows = useSelectedRows(list, keys);
  const virtualizer = useVirtualizer({
    count: keys.length,
    getScrollElement: () => viewport.current,
    observeElementRect: (instance, onChange) =>
      observeElementRect(instance, (rect) => {
        const lostHeight = (instance.scrollRect?.height ?? 0) - rect.height;
        onChange(rect);
        if (instance.options.followOnAppend) stayAtEnd(instance, scrollTop.current, lostHeight);
        recordScrollTop();
      }),
    scrollToFn: (offset, options, instance) => {
      elementScroll(offset, options, instance);
      recordScrollTop();
    },
    getItemKey,
    estimateSize: () => ESTIMATED_MESSAGE_HEIGHT,
    paddingStart: START_SPACE,
    paddingEnd: END_SPACE,
    overscan: 4,
    rangeExtractor: keepMounted(lastPlayedId === null ? -1 : keys.indexOf(lastPlayedId), ...selectedRows),
    anchorTo: held || finding ? "start" : "end",
    followOnAppend: !finding,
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
  useEffect(() => onViewportChange(viewport.current), [onViewportChange]);

  const followsQueue = useRef(false);
  useLayoutEffect(() => {
    if (!finding && followsQueue.current) virtualizer.scrollToEnd();
  }, [finding, lastId, virtualizer]);
  useLayoutEffect(() => {
    followsQueue.current = !finding && queue.messages.length > 0 && virtualizer.isAtEnd();
  });

  return (
    <TranscriptToggle value={hold}>
      <div className={cn(insetClassName, finding && "h-12 shrink-0")}>
        <div className="chat-column">
          <ChatFind
            open={finding}
            onOpenChange={setFinding}
            messages={messages}
            draft={draft}
            queued={queue.messages}
            list={list}
            virtualizer={virtualizer}
          />
        </div>
      </div>
      <ScrollArea
        className="flex-1"
        ref={viewport}
        contentClassName={insetClassName}
        observeContent={false}
        footer={<div className={insetClassName}>{footer}</div>}
        onScroll={recordScrollTop}
      >
        <div className="relative chat-column">
          <div
            ref={list}
            className="relative mx-chat-gutter overflow-y-clip"
            style={{ height: virtualizer.getTotalSize() }}
          >
            <ScrollAreaContentObserver />
            {virtualizer.getVirtualItems().map((row) => {
              const message = messageAt(row.index);
              if (!message) return null;
              const pending = message.id === draft?.id;
              const queued = row.index >= sentCount;
              const saved = messages[row.index];
              const startedAt = saved ? startOf(saved) : pending ? draft?.startedAt : undefined;
              const followsBreak =
                startedAt !== undefined && isAfterBreak(startedAt, messages[row.index - 1]);
              const dimmed = editedId !== null && message.id !== editedId;
              return (
                <div
                  key={row.key}
                  ref={virtualizer.measureElement}
                  data-index={row.index}
                  inert={dimmed}
                  onPlay={() => setLastPlayedId(message.id)}
                  className={cn(
                    "absolute inset-x-0 top-0 flex flex-col gap-chat-block transition-opacity",
                    dimmed && "opacity-50",
                    spaceAbove(message, messageAt(row.index - 1), followsBreak),
                  )}
                  style={{ transform: `translateY(${row.start}px)` }}
                >
                  {followsBreak ? <TimeBreak at={startedAt} /> : null}
                  {queue.paused && interruptedAt === null && row.index === steeringEnd ? (
                    <QueuePaused chatId={chat.id} resumable={fullAt === null} />
                  ) : null}
                  <Row
                    chatId={chat.id}
                    projectId={chat.projectId}
                    workingProjectId={chat.workingProjectId ?? chat.projectId}
                    message={message}
                    saved={saved}
                    actionsDisabled={actionsDisabled}
                    pending={pending}
                    queued={queued}
                    steering={queued && row.index < steeringEnd}
                    steered={draft?.steeredIds.includes(message.id) ?? false}
                    canSteer={canSteer}
                    retryable={needsSetup && message.id === lastId}
                    continuesFresh={!offersFresh && message.id === fullAt}
                    interrupted={message.id === interruptedAt}
                    onOpen={onOpen}
                    onEditQueued={onEditQueued}
                    onStartEdit={onStartEdit}
                    onDeleteFrom={onDeleteFrom}
                  />
                </div>
              );
            })}
          </div>
          <SelectionBar chat={chat} transcript={viewport} onQuote={onQuote} />
        </div>
      </ScrollArea>
    </TranscriptToggle>
  );
};
