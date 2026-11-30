import type { Chat, ChatMessage, ChatQueue, Draft } from "@starlight/client";
import { cn, ScrollArea } from "@starlight/ui";
import { elementScroll, observeElementRect, useVirtualizer, type Virtualizer } from "@tanstack/react-virtual";
import { memo, type Ref, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { ChatItem } from "#renderer/features/navigation/chat-links.ts";
import { referenceLinks } from "#renderer/features/references/reference-link.tsx";
import { RetrySetupButton } from "#renderer/features/worktrees/retry-setup-button.tsx";
import { glide } from "#renderer/lib/glide.ts";
import { EditedFiles } from "./edited-files.tsx";
import { generatedImages } from "./generated-image.tsx";
import { textOf } from "./message-text.ts";
import { Message } from "./message.tsx";
import { pictureEmbeds } from "./picture-embed.tsx";
import { QueuedMessageActions, QueuePaused } from "./queued-message.tsx";
import { SteerStatus } from "./steer-status.tsx";
import { TranscriptToggle } from "./use-transcript-panel.ts";

const ESTIMATED_MESSAGE_HEIGHT = 144;
const EDGE_SPACE = 32;
const AT_END_WITHIN_PX = 48;

export interface TranscriptHandle {
  readonly scrollToEnd: () => void;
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
  readonly pending: boolean;
  readonly queued: boolean;
  readonly steering: boolean;
  readonly steered: boolean;
  readonly retryable: boolean;
  readonly onOpen: (item: ChatItem) => void;
  readonly onEdit: (text: string) => void;
}

const Row = memo(
  ({
    chatId,
    projectId,
    workingProjectId,
    message,
    pending,
    queued,
    steering,
    steered,
    retryable,
    onOpen,
    onEdit,
  }: RowProps) => (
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
            <QueuedMessageActions
              chatId={chatId}
              messageId={message.id}
              onEdit={() => onEdit(textOf(message.parts))}
            />
          ) : null
        }
        renderLink={referenceLinks(workingProjectId).render}
        renderEmbed={pictureEmbeds(workingProjectId)}
        renderImage={generatedImages(chatId, projectId, (image) => onOpen({ _tag: "Image", image }))}
      />
      {pending ? null : <EditedFiles message={message} onOpen={onOpen} />}
      {retryable ? <RetrySetupButton chatId={chatId} /> : null}
    </>
  ),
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
  readonly coveredHeight: number | null;
  readonly onOpen: (item: ChatItem) => void;
  readonly onEdit: (text: string) => void;
  readonly className: string;
  readonly ref: Ref<TranscriptHandle>;
}

export const Transcript = ({
  chat,
  messages,
  draft,
  queue,
  coveredHeight,
  onOpen,
  onEdit,
  className,
  ref,
}: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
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
    paddingEnd: EDGE_SPACE + (coveredHeight ?? 0),
    overscan: 4,
    anchorTo: held ? "start" : "end",
    followOnAppend: true,
    scrollEndThreshold: AT_END_WITHIN_PX,
  });
  useImperativeHandle(ref, () => ({ scrollToEnd: () => virtualizer.scrollToEnd() }), [virtualizer]);
  useEffect(() => virtualizer.scrollToEnd(), [virtualizer]);

  const followsQueue = useRef(false);
  useLayoutEffect(() => {
    if (followsQueue.current) virtualizer.scrollToEnd();
  }, [lastId, virtualizer]);
  useLayoutEffect(() => {
    followsQueue.current = queue.messages.length > 0 && virtualizer.isAtEnd();
  });

  const lastCovered = useRef(coveredHeight);
  useLayoutEffect(() => {
    const previous = lastCovered.current;
    lastCovered.current = coveredHeight;
    if (coveredHeight === previous || !viewport.current || !content.current) return;
    const scrolledFrom = scrollTop.current;
    stayAtEnd(virtualizer, scrolledFrom, (coveredHeight ?? 0) - (previous ?? 0));
    scrollTop.current = viewport.current.scrollTop;
    if (previous !== null) glide(content.current, scrollTop.current - scrolledFrom, "add");
  }, [coveredHeight, virtualizer]);

  return (
    <TranscriptToggle value={hold}>
      <ScrollArea className="flex-1" ref={viewport} contentClassName={className} onScroll={recordScrollTop}>
        <div
          className="relative mx-chat-gutter overflow-y-clip"
          style={{ height: virtualizer.getTotalSize() }}
        >
          <div ref={content} className="absolute inset-0">
            {virtualizer.getVirtualItems().map((row) => {
              const message = rows[row.index];
              if (!message) return null;
              const pending = message.id === draft?.id;
              const queued = row.index >= sent.length;
              return (
                <div
                  key={row.key}
                  ref={virtualizer.measureElement}
                  data-index={row.index}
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
                    pending={pending}
                    queued={queued}
                    steering={queued && row.index < steeringEnd}
                    steered={draft?.steered.includes(message.id) ?? false}
                    retryable={needsSetup && message.id === lastId}
                    onOpen={onOpen}
                    onEdit={onEdit}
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
