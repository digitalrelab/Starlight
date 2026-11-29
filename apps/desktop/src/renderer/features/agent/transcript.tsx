import type { ChatMessage, Draft, FileId } from "@starlight/client";
import { ScrollArea } from "@starlight/ui";
import { elementScroll, observeElementRect, useVirtualizer, type Virtualizer } from "@tanstack/react-virtual";
import { memo, type Ref, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { referenceLinks } from "#renderer/features/references/reference-link.tsx";
import { glide } from "#renderer/lib/glide.ts";
import { generatedImages } from "./generated-image.tsx";
import { Message } from "./message.tsx";
import { pictureEmbeds } from "./picture-embed.tsx";
import { StepsToggle } from "./steps.tsx";

const ESTIMATED_MESSAGE_HEIGHT = 120;
const MESSAGE_GAP = 24;
const EDGE_SPACE = 32;
const AT_END_WITHIN_PX = 48;

export interface TranscriptHandle {
  readonly scrollToEnd: () => void;
}

type TranscriptMessage = Pick<ChatMessage, "id" | "role" | "parts">;

interface RowProps {
  readonly chatId: string;
  readonly projectId: string;
  readonly message: TranscriptMessage;
  readonly pending: boolean;
  readonly waitingSteps: ReadonlySet<string> | undefined;
  readonly onOpenImage: (image: FileId) => void;
}

const Row = memo(({ chatId, projectId, message, pending, waitingSteps, onOpenImage }: RowProps) => (
  <Message
    id={message.id}
    role={message.role}
    parts={message.parts}
    pending={pending}
    waitingSteps={waitingSteps}
    renderLink={referenceLinks(projectId).render}
    renderEmbed={pictureEmbeds(projectId)}
    renderImage={generatedImages(chatId, projectId, onOpenImage)}
  />
));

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
  readonly chatId: string;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly draft: Draft | null;
  readonly waitingSteps: ReadonlySet<string>;
  readonly coveredHeight: number | null;
  readonly projectId: string;
  readonly onOpenImage: (image: FileId) => void;
  readonly className: string;
  readonly ref: Ref<TranscriptHandle>;
}

export const Transcript = ({
  chatId,
  messages,
  draft,
  waitingSteps,
  coveredHeight,
  projectId,
  onOpenImage,
  className,
  ref,
}: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const scrollTop = useRef(0);
  const recordScrollTop = () => {
    scrollTop.current = viewport.current?.scrollTop ?? 0;
  };
  const rows: ReadonlyArray<TranscriptMessage> = [
    ...messages,
    ...(draft ? [{ id: draft.id, role: "assistant" as const, parts: draft.parts }] : []),
  ];
  const lastId = rows.at(-1)?.id ?? null;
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
    gap: MESSAGE_GAP,
    paddingStart: EDGE_SPACE,
    paddingEnd: EDGE_SPACE + (coveredHeight ?? 0),
    overscan: 4,
    anchorTo: held ? "start" : "end",
    followOnAppend: true,
    scrollEndThreshold: AT_END_WITHIN_PX,
  });
  useImperativeHandle(ref, () => ({ scrollToEnd: () => virtualizer.scrollToEnd() }), [virtualizer]);
  useEffect(() => virtualizer.scrollToEnd(), [virtualizer]);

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
    <StepsToggle value={hold}>
      <ScrollArea className="flex-1" ref={viewport} contentClassName={className} onScroll={recordScrollTop}>
        <div className="relative overflow-y-clip" style={{ height: virtualizer.getTotalSize() }}>
          <div ref={content} className="absolute inset-0">
            {virtualizer.getVirtualItems().map((row) => {
              const message = rows[row.index];
              if (!message) return null;
              const pending = message.id === draft?.id;
              return (
                <div
                  key={row.key}
                  ref={virtualizer.measureElement}
                  data-index={row.index}
                  className="absolute inset-x-0 top-0 flex flex-col"
                  style={{ transform: `translateY(${row.start}px)` }}
                >
                  <Row
                    chatId={chatId}
                    projectId={projectId}
                    message={message}
                    pending={pending}
                    waitingSteps={pending ? waitingSteps : undefined}
                    onOpenImage={onOpenImage}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </ScrollArea>
    </StepsToggle>
  );
};
