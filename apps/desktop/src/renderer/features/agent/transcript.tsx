import { Alert02Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatMessage, Draft, MessagePart } from "@starlight/client";
import { Markdown, openLinkAsText, type RenderLink } from "@starlight/markdown";
import { cn, Collapsible, Icon, ScrollArea } from "@starlight/ui";
import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { referenceLinks, renderReference } from "#renderer/features/references/reference-link.tsx";
import { thinking } from "#renderer/features/settings/chat.ts";
import { useStore } from "#renderer/lib/store.ts";
import { useQuiet } from "./use-quiet.ts";
import { useRevealedText } from "./use-revealed-text.ts";

const ESTIMATED_MESSAGE_HEIGHT = 120;
const MESSAGE_GAP = 24;
const EDGE_SPACE = 32;
const AT_END_WITHIN_PX = 48;
const STATUS_ICON_SIZE = 14;
const QUIET_MS = 800;
const THINKING_LABEL = "Thinking…";

export interface TranscriptHandle {
  readonly scrollToEnd: () => void;
}

interface Props {
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly draft: Draft | null;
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

const openThoughts = new Set<string>();

interface ThinkingPartProps extends TextPartProps {
  readonly id: string;
}

const ThinkingPart = memo(({ id, text, streaming, renderLink }: ThinkingPartProps) => (
  <Collapsible.Root
    defaultOpen={openThoughts.has(id)}
    onOpenChange={(open) => void (open ? openThoughts.add(id) : openThoughts.delete(id))}
  >
    <Collapsible.Trigger className="flex w-fit items-center gap-1 rounded-md text-subtle select-none focus-ring">
      <span className={cn("chat-text", streaming && "shimmer-text")}>
        {streaming ? THINKING_LABEL : "Thought"}
      </span>
      <Collapsible.Indicator />
    </Collapsible.Trigger>
    <Collapsible.Panel>
      <div className="mt-2 border-l border-default pl-3 text-subtle">
        <TextPart text={text} streaming={streaming} renderLink={renderLink} />
      </div>
    </Collapsible.Panel>
  </Collapsible.Root>
));

const ToolStatusIcon = ({ status }: Pick<ToolPart, "status">) =>
  status === "running" ? null : (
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

const isWaiting = (last: MessagePart | undefined, quiet: boolean) => {
  switch (last?._tag) {
    case undefined:
      return true;
    case "Tool":
      return last.status !== "running";
    case "Thinking":
      return false;
    default:
      return quiet;
  }
};

const Waiting = ({ parts }: { readonly parts: ReadonlyArray<MessagePart> }) => {
  const last = parts.at(-1);
  const quiet = useQuiet(last, QUIET_MS);
  return isWaiting(last, quiet) ? <p className="w-fit chat-text shimmer-text">{THINKING_LABEL}</p> : null;
};

interface ReplyProps {
  readonly id: string;
  readonly parts: ReadonlyArray<MessagePart>;
  readonly pending: boolean;
  readonly renderLink: RenderLink;
}

interface ReplyPartProps {
  readonly id: string;
  readonly part: MessagePart;
  readonly streaming: boolean;
  readonly renderLink: RenderLink;
}

const ReplyPart = ({ id, part, streaming, renderLink }: ReplyPartProps) => {
  switch (part._tag) {
    case "Text":
      return <TextPart text={part.text} streaming={streaming} renderLink={renderLink} />;
    case "Thinking":
      return <ThinkingPart id={id} text={part.text} streaming={streaming} renderLink={renderLink} />;
    case "Tool":
      return <ToolLine title={part.title} status={part.status} renderLink={renderLink} />;
    case "Stopped":
      return <p className="text-sm text-subtle">Stopped</p>;
    case "Failed":
      return <p className="text-sm text-danger">{part.message}</p>;
  }
};

const Reply = ({ id, parts, pending, renderLink }: ReplyProps) => {
  const showsThinking = useStore(thinking) === "show";
  const shown = showsThinking ? parts : parts.filter((part) => part._tag !== "Thinking");
  return (
    <div className="flex flex-col gap-2">
      {shown.map((part, index) => (
        <ReplyPart
          key={part._tag === "Tool" ? part.id : `${part._tag}-${index}`}
          id={`${id}-${index}`}
          part={part}
          streaming={pending && index === shown.length - 1}
          renderLink={renderLink}
        />
      ))}
      {pending ? <Waiting parts={shown} /> : null}
    </div>
  );
};

const textOf = (parts: ReadonlyArray<MessagePart>) =>
  parts.flatMap((part) => (part._tag === "Text" ? [part.text] : [])).join("\n\n");

interface MessageProps extends Pick<ChatMessage, "id" | "role" | "parts"> {
  readonly pending?: boolean;
  readonly renderLink?: RenderLink;
}

export const Message = ({ id, role, parts, pending = false, renderLink = renderReference }: MessageProps) =>
  role === "user" ? (
    <Markdown
      value={textOf(parts)}
      renderLink={renderLink}
      className="max-w-[80%] self-end rounded-lg bg-neutral px-3 py-2 chat-text whitespace-pre-line"
    />
  ) : (
    <Reply id={id} parts={parts} pending={pending} renderLink={renderLink} />
  );

export const Transcript = ({ messages, draft, projectId, className, ref }: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const renderLink = referenceLinks(projectId).render;
  const rows: ReadonlyArray<Pick<ChatMessage, "id" | "role" | "parts">> = [
    ...messages,
    ...(draft ? [{ id: draft.id, role: "assistant" as const, parts: draft.parts }] : []),
  ];
  const lastId = rows.at(-1)?.id;
  const [heldAt, setHeldAt] = useState<string>();
  const held = heldAt !== undefined && heldAt === lastId;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewport.current,
    getItemKey: (index) => rows[index]?.id ?? index,
    estimateSize: () => ESTIMATED_MESSAGE_HEIGHT,
    gap: MESSAGE_GAP,
    paddingStart: EDGE_SPACE,
    paddingEnd: EDGE_SPACE,
    overscan: 4,
    anchorTo: held ? "start" : "end",
    followOnAppend: true,
    scrollEndThreshold: AT_END_WITHIN_PX,
  });
  useImperativeHandle(ref, () => ({ scrollToEnd: () => virtualizer.scrollToEnd() }), [virtualizer]);
  useEffect(() => virtualizer.scrollToEnd(), [virtualizer]);

  return (
    <ScrollArea className="flex-1" ref={viewport} contentClassName={className}>
      <div
        className="relative"
        style={{ height: virtualizer.getTotalSize() }}
        onClick={draft ? undefined : () => setHeldAt(lastId)}
      >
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
              />
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
};
