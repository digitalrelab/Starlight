import type { ChatMessage, MessagePart } from "@starlight/client";
import { Markdown } from "@starlight/markdown";
import { useStore } from "@starlight/store";
import { renderReference } from "#renderer/features/references/reference-link.tsx";
import type { RenderImage } from "./generated-image.tsx";
import { Activity, type Step, Steps } from "./steps.tsx";
import { TextPart, type TextRenderers } from "./text-part.tsx";
import { thinking } from "./thinking.ts";
import { useQuiet } from "./use-quiet.ts";

const QUIET_MS = 800;

type Block =
  | { readonly start: number; readonly steps: Array<Step> }
  | { readonly start: number; readonly steps?: undefined; readonly part: Exclude<MessagePart, Step> };

const blocksOf = (parts: ReadonlyArray<MessagePart>) => {
  const blocks: Array<Block> = [];
  parts.forEach((part, start) => {
    if (part._tag !== "Thinking" && part._tag !== "Tool") {
      blocks.push({ start, part });
      return;
    }
    const steps = blocks.at(-1)?.steps;
    if (steps) steps.push(part);
    else blocks.push({ start, steps: [part] });
  });
  return blocks;
};

interface PauseProps {
  readonly last: Block | undefined;
  readonly waiting: boolean;
}

const Pause = ({ last, waiting }: PauseProps) => {
  const part = last?.steps ? undefined : last?.part;
  const quiet = useQuiet(part, QUIET_MS);
  const paused =
    last === undefined ||
    (part?._tag === "Image" && part.state._tag !== "Generating") ||
    (part?._tag === "Text" && quiet);
  return paused ? <Activity waiting={waiting} /> : null;
};

interface ReplyRenderers extends TextRenderers {
  readonly renderImage?: RenderImage | undefined;
}

interface PartProps extends ReplyRenderers {
  readonly part: Exclude<MessagePart, Step>;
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
  readonly waiting: boolean;
}

const Reply = ({ id, parts, pending, waiting, ...renderers }: ReplyProps) => {
  const showsThinking = useStore(thinking) === "show";
  const blocks = blocksOf(showsThinking ? parts : parts.filter((part) => part._tag !== "Thinking"));
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((block) => {
        const active = pending && block === blocks.at(-1);
        return block.steps ? (
          <Steps
            key={block.start}
            id={`${id}-${block.start}`}
            steps={block.steps}
            active={active}
            waiting={waiting}
            renderLink={renderers.renderLink}
          />
        ) : (
          <ReplyPart key={block.start} part={block.part} streaming={active} {...renderers} />
        );
      })}
      {pending ? <Pause last={blocks.at(-1)} waiting={waiting} /> : null}
    </div>
  );
};

const textOf = (parts: ReadonlyArray<MessagePart>) =>
  parts.flatMap((part) => (part._tag === "Text" ? [part.text] : [])).join("\n\n");

interface MessageProps extends Pick<ChatMessage, "id" | "role" | "parts">, Partial<ReplyRenderers> {
  readonly pending?: boolean;
  readonly waiting?: boolean;
}

export const Message = ({
  id,
  role,
  parts,
  pending = false,
  waiting = false,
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
    <Reply id={id} parts={parts} pending={pending} waiting={waiting} renderLink={renderLink} {...renderers} />
  );
