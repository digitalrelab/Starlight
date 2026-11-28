import { Alert02Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatMessage, MessagePart } from "@starlight/client";
import { Markdown, openLinkAsText, type RenderEmbed, type RenderLink } from "@starlight/markdown";
import { useStore } from "@starlight/store";
import { cn, Collapsible, Icon } from "@starlight/ui";
import { createContext, memo, use } from "react";
import { renderReference } from "#renderer/features/references/reference-link.tsx";
import { thinking } from "./thinking.ts";
import { useQuiet } from "./use-quiet.ts";
import { useRevealedText } from "./use-revealed-text.ts";

const STATUS_ICON_SIZE = 14;
const QUIET_MS = 800;
const THINKING_LABEL = "Thinking…";

export const ThinkingToggle = createContext(() => {});

type ToolPart = Extract<MessagePart, { readonly _tag: "Tool" }>;

interface TextPartProps {
  readonly text: string;
  readonly streaming: boolean;
  readonly renderLink: RenderLink;
  readonly renderEmbed?: RenderEmbed | undefined;
}

const TextPart = memo(({ text, streaming, renderLink, renderEmbed }: TextPartProps) => {
  const revealed = useRevealedText(text);
  const shown = streaming || revealed.length < text.length ? openLinkAsText(revealed) : revealed;
  return (
    <Markdown
      value={shown}
      renderLink={renderLink}
      renderEmbed={renderEmbed}
      className="chat-text whitespace-pre-line"
    />
  );
});

const openThinking = new Set<string>();

interface ThinkingPartProps extends Omit<TextPartProps, "renderEmbed"> {
  readonly id: string;
}

const ThinkingPart = memo(({ id, text, streaming, renderLink }: ThinkingPartProps) => {
  const onToggle = use(ThinkingToggle);
  return (
    <Collapsible.Root
      defaultOpen={openThinking.has(id)}
      onOpenChange={(open) => {
        onToggle();
        if (open) openThinking.add(id);
        else openThinking.delete(id);
      }}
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
  );
});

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

const Waiting = ({ parts }: { readonly parts: ReadonlyArray<MessagePart> }) => {
  const last = parts.at(-1);
  const quiet = useQuiet(last, QUIET_MS);
  const waiting =
    last === undefined ||
    (last._tag === "Tool" && last.status !== "running") ||
    (last._tag === "Text" && quiet);
  return waiting ? <p className="w-fit chat-text shimmer-text">{THINKING_LABEL}</p> : null;
};

interface ReplyProps {
  readonly id: string;
  readonly parts: ReadonlyArray<MessagePart>;
  readonly pending: boolean;
  readonly renderLink: RenderLink;
  readonly renderEmbed: RenderEmbed | undefined;
}

interface ReplyPartProps {
  readonly id: string;
  readonly part: MessagePart;
  readonly streaming: boolean;
  readonly renderLink: RenderLink;
  readonly renderEmbed: RenderEmbed | undefined;
}

const ReplyPart = ({ id, part, streaming, renderLink, renderEmbed }: ReplyPartProps) => {
  switch (part._tag) {
    case "Text":
      return (
        <TextPart text={part.text} streaming={streaming} renderLink={renderLink} renderEmbed={renderEmbed} />
      );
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

const Reply = ({ id, parts, pending, renderLink, renderEmbed }: ReplyProps) => {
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
          renderEmbed={renderEmbed}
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
  readonly renderEmbed?: RenderEmbed | undefined;
}

export const Message = ({
  id,
  role,
  parts,
  pending = false,
  renderLink = renderReference,
  renderEmbed,
}: MessageProps) =>
  role === "user" ? (
    <Markdown
      value={textOf(parts)}
      renderLink={renderLink}
      className="max-w-[80%] self-end rounded-lg bg-neutral px-3 py-2 chat-text whitespace-pre-line"
    />
  ) : (
    <Reply id={id} parts={parts} pending={pending} renderLink={renderLink} renderEmbed={renderEmbed} />
  );
