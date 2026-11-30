import type { ChatMessage, MessagePart } from "@starlight/client";
import { Markdown } from "@starlight/markdown";
import { useStore } from "@starlight/store";
import { cn } from "@starlight/ui";
import type { ReactNode } from "react";
import { renderReference } from "#renderer/features/references/reference-link.tsx";
import { Activity } from "./activity.tsx";
import type { RenderImage } from "./chat-image.ts";
import { textOf } from "./message-text.ts";
import { ResultCard } from "./result-card.tsx";
import { StepLine, StepToggle } from "./step-line.tsx";
import { StepTimeline } from "./step-timeline.tsx";
import { isRejectedResult, isResult, isRunning, isSetup, type ResultStep, type Step } from "./step.ts";
import { Steps } from "./steps.tsx";
import { TextPart, type TextRenderers } from "./text-part.tsx";
import { thinking } from "./thinking.ts";
import { useQuiet } from "./use-quiet.ts";

type Content = Exclude<MessagePart, Step>;

type Block =
  | { readonly _tag: "Setup" | "Steps"; readonly start: number; readonly steps: Array<Step> }
  | { readonly _tag: "Result"; readonly start: number; readonly step: ResultStep }
  | { readonly _tag: "Content"; readonly start: number; readonly part: Content };

const blocksOf = (parts: ReadonlyArray<MessagePart>) => {
  const blocks: Array<Block> = [];
  parts.forEach((part, start) => {
    if (isResult(part)) {
      blocks.push({ _tag: "Result", start, step: part });
      return;
    }
    if (part._tag !== "Thinking" && part._tag !== "Tool") {
      blocks.push({ _tag: "Content", start, part });
      return;
    }
    const _tag = isSetup(part) ? "Setup" : "Steps";
    const last = blocks.at(-1);
    if (last && "steps" in last && last._tag === _tag) last.steps.push(part);
    else blocks.push({ _tag, start, steps: [part] });
  });
  return blocks;
};

const isWork = (block: Block) => "steps" in block || (block._tag === "Content" && block.part._tag === "Text");

const foldWork = (blocks: ReadonlyArray<Block>) => {
  const end = blocks.findLastIndex((block) => "steps" in block);
  const isFolded = (block: Block, index: number) => index <= end && isWork(block);
  return {
    folded: blocks.filter(isFolded),
    shown: blocks.filter((block, index) => !isFolded(block, index)),
  };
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
        <TextPart
          text={part.text}
          streaming={streaming}
          renderLink={renderLink}
          renderEmbed={renderEmbed}
          className="chat-text [&>pre]:-mx-chat-gutter [&>pre]:px-chat-gutter"
        />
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
  readonly onAnswer: ((answer: string) => void) | undefined;
}

const Reply = ({ id, parts, pending, onAnswer, ...renderers }: ReplyProps) => {
  const showsThinking = useStore(thinking) === "show";
  const shown = parts.filter(
    (part) => (showsThinking || part._tag !== "Thinking") && !isRejectedResult(part),
  );
  const blocks = blocksOf(shown);
  const anyRunning = shown.some(isRunning);
  const showsResult = !pending && blocks.some((block) => block._tag === "Result");
  const { folded, shown: visible } = showsResult ? foldWork(blocks) : { folded: [], shown: blocks };
  const render = (block: Block) => {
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
      case "Result":
        return (
          <ResultCard key={block.start} id={block.step.id} result={block.step.result} onAnswer={onAnswer} />
        );
      case "Content":
        return <ReplyPart key={block.start} part={block.part} streaming={active} {...renderers} />;
    }
  };
  return (
    <div className="flex flex-col gap-chat-block">
      {visible.map(render)}
      {folded.length > 0 ? (
        <StepToggle
          id={`${id}-work`}
          line={<StepLine>How it was done</StepLine>}
          panelClassName="-mx-chat-gutter px-chat-gutter"
        >
          <div className="flex flex-col gap-chat-block pt-chat-block">{folded.map(render)}</div>
        </StepToggle>
      ) : null}
      {pending ? <Pause last={shown.at(-1)} anyRunning={anyRunning} /> : null}
    </div>
  );
};

interface QuestionProps extends Pick<ReplyRenderers, "renderLink"> {
  readonly parts: ReadonlyArray<MessagePart>;
  readonly queued: boolean;
  readonly images: ReactNode;
  readonly actions: ReactNode;
}

const Question = ({ parts, queued, images, actions, renderLink }: QuestionProps) => {
  const text = textOf(parts);
  return (
    <div className="group/message relative flex flex-col items-end gap-1">
      {images ? (
        <div className={cn("max-w-[80%] transition-opacity not-last:mb-1", queued && "opacity-60")}>
          {images}
        </div>
      ) : null}
      {text === "" ? null : (
        <Markdown
          value={text}
          renderLink={renderLink}
          className={cn(
            "max-w-[80%] rounded-lg px-4 py-2.5 chat-text whitespace-pre-line transition-colors",
            queued ? "-m-px border border-dashed border-input text-subtle" : "bg-neutral",
          )}
        />
      )}
      {actions}
    </div>
  );
};

interface MessageProps extends Pick<ChatMessage, "id" | "role" | "parts">, Partial<ReplyRenderers> {
  readonly pending?: boolean;
  readonly queued?: boolean;
  readonly images?: ReactNode;
  readonly actions?: ReactNode;
  readonly onAnswer?: ((answer: string) => void) | undefined;
}

export const Message = ({
  id,
  role,
  parts,
  pending = false,
  queued = false,
  images,
  actions,
  onAnswer,
  renderLink = renderReference,
  ...renderers
}: MessageProps) =>
  role === "user" ? (
    <Question parts={parts} queued={queued} images={images} actions={actions} renderLink={renderLink} />
  ) : (
    <Reply
      id={id}
      parts={parts}
      pending={pending}
      onAnswer={onAnswer}
      renderLink={renderLink}
      {...renderers}
    />
  );
