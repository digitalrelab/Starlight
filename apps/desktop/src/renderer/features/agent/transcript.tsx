import { Alert02Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatMessage, Draft, MessagePart } from "@starlight/client";
import { Markdown, openLinkAsText, type RenderLink } from "@starlight/markdown";
import { cn, Icon, ScrollArea, Spinner } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, type Ref, useEffect, useImperativeHandle, useRef } from "react";
import { projectLinkRenderer, renderReference } from "#renderer/features/references/reference-link.tsx";
import { useRevealedText } from "./use-revealed-text.ts";

const ESTIMATED_MESSAGE_HEIGHT = 120;
const MESSAGE_GAP = 24;
const EDGE_SPACE = 32;
const AT_END_WITHIN_PX = 48;
const STATUS_ICON_SIZE = 14;

export interface TranscriptHandle {
  readonly scrollToEnd: () => void;
}

interface Props {
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly draft: Draft | null;
  readonly failure: string | null;
  readonly projectId: string | null;
  readonly className: string;
  readonly ref: Ref<TranscriptHandle>;
}

type ToolPart = Extract<MessagePart, { readonly _tag: "Tool" }>;

interface TextPartProps {
  readonly text: string;
  readonly streaming: boolean;
  readonly renderLink: RenderLink;
}

const TextPart = memo(({ text, streaming, renderLink }: TextPartProps) => {
  const revealed = useRevealedText(text);
  const shown = streaming || revealed.length < text.length ? openLinkAsText(revealed) : revealed;
  return <Markdown value={shown} renderLink={renderLink} className="chat-text whitespace-pre-line" />;
});

const ToolStatusIcon = ({ status }: Pick<ToolPart, "status">) =>
  status === "running" ? (
    <Spinner size={STATUS_ICON_SIZE} />
  ) : (
    <Icon
      icon={status === "failed" ? Alert02Icon : Tick02Icon}
      size={STATUS_ICON_SIZE}
      className={status === "failed" ? "text-danger" : "text-subtlest"}
    />
  );

interface ToolLineProps extends Pick<ToolPart, "title" | "status"> {
  readonly renderLink: RenderLink;
}

const ToolLine = memo(({ title, status, renderLink }: ToolLineProps) => (
  <div className="flex items-center gap-2 text-subtle">
    <span className="flex size-4 shrink-0 items-center justify-center">
      <ToolStatusIcon status={status} />
    </span>
    <Markdown
      value={title}
      renderLink={renderLink}
      className={cn("min-w-0 chat-text", status === "running" && "shimmer-text")}
    />
  </div>
));

const isWaiting = (parts: ReadonlyArray<MessagePart>) => {
  const last = parts.at(-1);
  return last === undefined || (last._tag === "Tool" && last.status !== "running");
};

interface ReplyProps {
  readonly parts: ReadonlyArray<MessagePart>;
  readonly pending: boolean;
  readonly renderLink: RenderLink;
}

const Reply = ({ parts, pending, renderLink }: ReplyProps) => (
  <div className="flex flex-col gap-2">
    {parts.map((part, index) =>
      part._tag === "Text" ? (
        <TextPart
          key={`text-${index}`}
          text={part.text}
          streaming={pending && index === parts.length - 1}
          renderLink={renderLink}
        />
      ) : (
        <ToolLine key={part.id} title={part.title} status={part.status} renderLink={renderLink} />
      ),
    )}
    {pending && isWaiting(parts) ? <p className="w-fit chat-text shimmer-text">Thinking…</p> : null}
  </div>
);

const textOf = (parts: ReadonlyArray<MessagePart>) =>
  parts.flatMap((part) => (part._tag === "Text" ? [part.text] : [])).join("\n\n");

interface MessageProps extends Pick<ChatMessage, "role" | "parts"> {
  readonly pending?: boolean;
  readonly renderLink?: RenderLink;
}

export const Message = ({ role, parts, pending = false, renderLink = renderReference }: MessageProps) =>
  role === "user" ? (
    <Markdown
      value={textOf(parts)}
      renderLink={renderLink}
      className="max-w-[80%] self-end rounded-lg bg-neutral px-3 py-2 chat-text whitespace-pre-line"
    />
  ) : (
    <Reply parts={parts} pending={pending} renderLink={renderLink} />
  );

type Row =
  | { readonly id: string; readonly role: ChatMessage["role"]; readonly parts: ReadonlyArray<MessagePart> }
  | { readonly id: string; readonly role: "failure"; readonly text: string };

const FAILURE_ROW = "failure";

interface RowContentProps {
  readonly row: Row;
  readonly pending: boolean;
  readonly renderLink: RenderLink;
}

const RowContent = ({ row, pending, renderLink }: RowContentProps) =>
  row.role === "failure" ? (
    <p className="text-sm text-danger">{row.text}</p>
  ) : (
    <Message role={row.role} parts={row.parts} pending={pending} renderLink={renderLink} />
  );

export const Transcript = ({ messages, draft, failure, projectId, className, ref }: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const renderLink = projectId === null ? renderReference : projectLinkRenderer(projectId);
  const rows: ReadonlyArray<Row> = [
    ...messages,
    ...(draft ? [{ id: draft.id, role: "assistant" as const, parts: draft.parts }] : []),
    ...(failure ? [{ id: FAILURE_ROW, role: "failure" as const, text: failure }] : []),
  ];
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport.current,
    getItemKey: (index) => rows[index]?.id ?? index,
    estimateSize: () => ESTIMATED_MESSAGE_HEIGHT,
    gap: MESSAGE_GAP,
    paddingStart: EDGE_SPACE,
    paddingEnd: EDGE_SPACE,
    overscan: 4,
    anchorTo: "end",
    followOnAppend: true,
    scrollEndThreshold: AT_END_WITHIN_PX,
  });
  useImperativeHandle(ref, () => ({ scrollToEnd: () => virtualizer.scrollToEnd() }), [virtualizer]);
  useEffect(() => virtualizer.scrollToEnd(), [virtualizer]);

  return (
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
              <RowContent row={content} pending={content.id === draft?.id} renderLink={renderLink} />
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
};
