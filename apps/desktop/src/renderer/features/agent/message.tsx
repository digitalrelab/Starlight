import type { ChatMessage, MessagePart } from "@starlight/client";
import { Markdown } from "@starlight/markdown";
import { useStore } from "@starlight/store";
import { Fragment } from "react";
import { renderReference } from "#renderer/features/references/reference-link.tsx";
import { Activity } from "./activity.tsx";
import type { RenderImage } from "./generated-image.tsx";
import { StepTimeline } from "./step-timeline.tsx";
import { isRunning, isSetup, type Step } from "./step.ts";
import { Steps } from "./steps.tsx";
import { TextPart, type TextRenderers } from "./text-part.tsx";
import { thinking } from "./thinking.ts";
import { useQuiet } from "./use-quiet.ts";

type Content = Exclude<MessagePart, Step>;

type Block =
  | { readonly _tag: "Setup" | "Steps"; readonly start: number; readonly steps: Array<Step> }
  | { readonly _tag: "Content"; readonly start: number; readonly part: Content };

const blocksOf = (parts: ReadonlyArray<MessagePart>) => {
  const blocks: Array<Block> = [];
  parts.forEach((part, start) => {
    if (part._tag !== "Thinking" && part._tag !== "Tool") {
      blocks.push({ _tag: "Content", start, part });
      return;
    }
    const _tag = isSetup(part) ? "Setup" : "Steps";
    const last = blocks.at(-1);
    if (last?._tag === _tag) last.steps.push(part);
    else blocks.push({ _tag, start, steps: [part] });
  });
  return blocks;
};

interface PauseProps {
  readonly last: MessagePart | undefined;
  readonly anyRunning: boolean;
}

const Pause = ({ last, anyRunning }: PauseProps) => {
  const quiet = useQuiet(last);
  const paused =
    last === undefined ||
    (last._tag === "Image" && last.state._tag !== "Generating") ||
    ((last._tag === "Text" || isSetup(last)) && quiet);
  return paused && !anyRunning ? <Activity /> : null;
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
}

const Reply = ({ id, parts, pending, ...renderers }: ReplyProps) => {
  const showsThinking = useStore(thinking) === "show";
  const shown = showsThinking ? parts : parts.filter((part) => part._tag !== "Thinking");
  const blocks = blocksOf(shown);
  const anyRunning = shown.some(isRunning);
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((block) => {
        const active = pending && block === blocks.at(-1);
        switch (block._tag) {
          case "Setup":
            return (
              <StepTimeline
                key={block.start}
                steps={block.steps}
                active={active}
                renderLink={renderers.renderLink}
              />
            );
          case "Steps":
            return (
              <Steps
                key={block.start}
                id={`${id}-${block.start}`}
                steps={block.steps}
                active={active}
                anyRunning={anyRunning}
                renderLink={renderers.renderLink}
              />
            );
          case "Content":
            return <ReplyPart key={block.start} part={block.part} streaming={active} {...renderers} />;
        }
      })}
      {pending ? <Pause last={shown.at(-1)} anyRunning={anyRunning} /> : null}
    </div>
  );
};

const textOf = (parts: ReadonlyArray<MessagePart>) =>
  parts.flatMap((part) => (part._tag === "Text" ? [part.text] : [])).join("\n\n");

type QuestionProps = Pick<ReplyRenderers, "renderLink" | "renderImage"> & Pick<ChatMessage, "parts">;

const Question = ({ parts, renderLink, renderImage }: QuestionProps) => {
  const text = textOf(parts);
  const images = parts.filter((part) => part._tag === "Image");
  return (
    <div className="flex flex-col items-end gap-2">
      {images.length > 0 ? (
        <div className="flex max-w-[80%] flex-wrap justify-end gap-2">
          {images.map(({ id, state }) => (
            <Fragment key={id}>{renderImage?.(state)}</Fragment>
          ))}
        </div>
      ) : null}
      {text === "" ? null : (
        <Markdown
          value={text}
          renderLink={renderLink}
          className="max-w-[80%] rounded-lg bg-neutral px-3 py-2 chat-text whitespace-pre-line"
        />
      )}
    </div>
  );
};

interface MessageProps extends Pick<ChatMessage, "id" | "role" | "parts">, Partial<ReplyRenderers> {
  readonly pending?: boolean;
}

export const Message = ({
  id,
  role,
  parts,
  pending = false,
  renderLink = renderReference,
  ...renderers
}: MessageProps) =>
  role === "user" ? (
    <Question parts={parts} renderLink={renderLink} renderImage={renderers.renderImage} />
  ) : (
    <Reply id={id} parts={parts} pending={pending} renderLink={renderLink} {...renderers} />
  );
