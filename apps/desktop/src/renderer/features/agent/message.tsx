import type { ChatMessage, MessagePart } from "@starlight/client";
import { Markdown } from "@starlight/markdown";
import { useStore } from "@starlight/store";
import { renderReference } from "#renderer/features/references/reference-link.tsx";
import { Activity } from "./activity.tsx";
import type { RenderImage } from "./generated-image.tsx";
import { isRunning, type Step, Steps } from "./steps.tsx";
import { TextPart, type TextRenderers } from "./text-part.tsx";
import { thinking } from "./thinking.ts";
import { useQuiet } from "./use-quiet.ts";

type Content = Exclude<MessagePart, Step>;

type Block =
  | { readonly _tag: "Steps"; readonly start: number; readonly steps: Array<Step> }
  | { readonly _tag: "Content"; readonly start: number; readonly part: Content };

const blocksOf = (parts: ReadonlyArray<MessagePart>) => {
  const blocks: Array<Block> = [];
  parts.forEach((part, start) => {
    if (part._tag !== "Thinking" && part._tag !== "Tool") {
      blocks.push({ _tag: "Content", start, part });
      return;
    }
    const last = blocks.at(-1);
    if (last?._tag === "Steps") last.steps.push(part);
    else blocks.push({ _tag: "Steps", start, steps: [part] });
  });
  return blocks;
};

const Pause = ({ last }: { readonly last: MessagePart | undefined }) => {
  const quiet = useQuiet(last);
  const paused =
    last === undefined ||
    (last._tag === "Image" && last.state._tag !== "Generating") ||
    (last._tag === "Text" && quiet);
  return paused ? <Activity /> : null;
};

interface ReplyRenderers extends TextRenderers {
  readonly renderImage?: RenderImage | undefined;
}

interface PartProps extends ReplyRenderers {
  readonly part: Content;
  readonly streaming: boolean;
}

const ReplyPart = ({ part, streaming, renderLink, renderEmbed, renderImage }: PartProps) => {
  switch (part._tag) {
    case "Text":
      return (
        <TextPart text={part.text} streaming={streaming} renderLink={renderLink} renderEmbed={renderEmbed} />
      );
    case "Image":
      return renderImage?.(part.state);
    case "Stopped":
      return <p className="text-sm text-subtle">Stopped</p>;
    case "Failed":
      return <p className="text-sm text-danger">{part.message}</p>;
  }
};

interface ReplyProps extends ReplyRenderers {
  readonly id: string;
  readonly parts: ReadonlyArray<MessagePart>;
  readonly pending: boolean;
  readonly waitingSteps: ReadonlySet<string>;
}

const Reply = ({ id, parts, pending, waitingSteps, ...renderers }: ReplyProps) => {
  const showsThinking = useStore(thinking) === "show";
  const shown = showsThinking ? parts : parts.filter((part) => part._tag !== "Thinking");
  const blocks = blocksOf(shown);
  const busy = shown.some(isRunning);
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((block) => {
        const active = pending && block === blocks.at(-1);
        return block._tag === "Steps" ? (
          <Steps
            key={block.start}
            id={`${id}-${block.start}`}
            steps={block.steps}
            active={active}
            busy={busy}
            waitingSteps={waitingSteps}
            renderLink={renderers.renderLink}
          />
        ) : (
          <ReplyPart key={block.start} part={block.part} streaming={active} {...renderers} />
        );
      })}
      {pending && !busy ? <Pause last={shown.at(-1)} /> : null}
    </div>
  );
};

const textOf = (parts: ReadonlyArray<MessagePart>) =>
  parts.flatMap((part) => (part._tag === "Text" ? [part.text] : [])).join("\n\n");

const NONE: ReadonlySet<string> = new Set();

interface MessageProps extends Pick<ChatMessage, "id" | "role" | "parts">, Partial<ReplyRenderers> {
  readonly pending?: boolean;
  readonly waitingSteps?: ReadonlySet<string> | undefined;
}

export const Message = ({
  id,
  role,
  parts,
  pending = false,
  waitingSteps = NONE,
  renderLink = renderReference,
  ...renderers
}: MessageProps) =>
  role === "user" ? (
    <Markdown
      value={textOf(parts)}
      renderLink={renderLink}
      className="max-w-[80%] self-end rounded-lg bg-neutral px-3 py-2 chat-text whitespace-pre-line"
    />
  ) : (
    <Reply
      id={id}
      parts={parts}
      pending={pending}
      waitingSteps={waitingSteps}
      renderLink={renderLink}
      {...renderers}
    />
  );
