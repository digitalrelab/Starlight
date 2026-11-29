import type { ChatMessage, Draft, FileId } from "@starlight/client";
import { ScrollArea } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { referenceLinks } from "#renderer/features/references/reference-link.tsx";
import { generatedImages } from "./generated-image.tsx";
import { Message, ThinkingToggle } from "./message.tsx";
import { pictureEmbeds } from "./picture-embed.tsx";

const ESTIMATED_MESSAGE_HEIGHT = 120;
const MESSAGE_GAP = 24;
const EDGE_SPACE = 32;
const AT_END_WITHIN_PX = 48;

export interface TranscriptHandle {
  readonly scrollToEnd: () => void;
}

interface Props {
  readonly chatId: string;
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly draft: Draft | null;
  readonly projectId: string | null;
  readonly onOpenImage: (image: FileId) => void;
  readonly className: string;
  readonly ref: Ref<TranscriptHandle>;
}

export const Transcript = ({ chatId, messages, draft, projectId, onOpenImage, className, ref }: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const renderLink = referenceLinks(projectId).render;
  const renderEmbed = pictureEmbeds(projectId);
  const renderImage = generatedImages(chatId, projectId, onOpenImage);
  const rows: ReadonlyArray<Pick<ChatMessage, "id" | "role" | "parts">> = [
    ...messages,
    ...(draft ? [{ id: draft.id, role: "assistant" as const, parts: draft.parts }] : []),
  ];
  const lastId = rows.at(-1)?.id ?? null;
  const [heldAt, setHeldAt] = useState<string | null>();
  const idle = draft === null;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport.current,
    getItemKey: (index) => rows[index]?.id ?? index,
    estimateSize: () => ESTIMATED_MESSAGE_HEIGHT,
    gap: MESSAGE_GAP,
    paddingStart: EDGE_SPACE,
    paddingEnd: EDGE_SPACE,
    overscan: 4,
    anchorTo: heldAt === lastId ? "start" : "end",
    followOnAppend: true,
    scrollEndThreshold: AT_END_WITHIN_PX,
  });
  useImperativeHandle(ref, () => ({ scrollToEnd: () => virtualizer.scrollToEnd() }), [virtualizer]);
  useEffect(() => virtualizer.scrollToEnd(), [virtualizer]);

  return (
    <ThinkingToggle value={() => idle && setHeldAt(lastId)}>
      <ScrollArea className="flex-1" ref={viewport} contentClassName={className}>
        <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((row) => {
            const content = rows[row.index];
            if (!content) return null;
            return (
              <div
                key={row.key}
                ref={virtualizer.measureElement}
                data-index={row.index}
                className="absolute inset-x-0 top-0 flex flex-col"
                style={{ transform: `translateY(${row.start}px)` }}
              >
                <Message
                  id={content.id}
                  role={content.role}
                  parts={content.parts}
                  pending={content.id === draft?.id}
                  renderLink={renderLink}
                  renderEmbed={renderEmbed}
                  renderImage={renderImage}
                />
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </ThinkingToggle>
  );
};
