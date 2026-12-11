import {
  type ChatMessage,
  type Generation,
  isAskingQuestions,
  isCompacting,
  isCreatingPage,
  isStartingFresh,
  isSubagentRunning,
  isToolUnfinished,
  type MessagePart,
} from "@starlight/client";
import { type LinkGroups, Markdown } from "@starlight/markdown";
import { useStore } from "@starlight/store";
import { cn } from "@starlight/ui";
import type { ReactNode } from "react";
import { renderReference } from "#renderer/features/references/reference-link.tsx";
import { ThinkingActivity } from "./activity.tsx";
import type { RenderImage } from "./chat-image.ts";
import { Compaction } from "./compaction.tsx";
import { renderCopyCodeButton } from "./copy-code-button.tsx";
import { FreshContext } from "./fresh-context.tsx";
import { MESSAGE_TEXT, textOf } from "./message-text.ts";
import type { RenderPage } from "./pages/page-card.tsx";
import type { ProcessEndedPart } from "./processes/process-ended.tsx";
import { GenerationEndedLine } from "./generations/generation-ended.tsx";
import { PullRequestMergedLine } from "./pull-request-merged.tsx";
import { QuestionsLine } from "./questions/questions-line.tsx";
import { StepTimeline } from "./step-timeline.tsx";
import { isSetup, type Step } from "./step.ts";
import { Steps } from "./steps.tsx";
import { SubagentList } from "./subagents/subagent-list.tsx";
import { type NestedPart, nestSteps, type Subagent } from "./subagents/subagents.ts";
import { TextPart, type TextRenderers } from "./text-part.tsx";
import { thinking } from "./thinking.ts";
import { useQuiet } from "./use-quiet.ts";

type Content = Exclude<NestedPart, Step | Subagent>;

type Block =
  | { readonly _tag: "Setup" | "Steps"; readonly start: number; readonly steps: Array<Step> }
  | { readonly _tag: "Subagents"; readonly start: number; readonly subagents: Array<Subagent> }
  | { readonly _tag: "Content"; readonly start: number; readonly part: Content };

const blocksOf = (parts: ReadonlyArray<NestedPart>) => {
  const blocks: Array<Block> = [];
  parts.forEach((part, start) => {
    const last = blocks.at(-1);
    if (part._tag === "Subagent") {
      if (last?._tag === "Subagents") last.subagents.push(part);
      else blocks.push({ _tag: "Subagents", start, subagents: [part] });
      return;
    }
    if (part._tag !== "Thinking" && part._tag !== "Tool") {
      blocks.push({ _tag: "Content", start, part });
      return;
    }
    const _tag = isSetup(part) ? "Setup" : "Steps";
    if (last?._tag === _tag) last.steps.push(part);
    else blocks.push({ _tag, start, steps: [part] });
  });
  return blocks;
};

interface PauseProps {
  readonly last: NestedPart | undefined;
  readonly anyRunning: boolean;
}

const Pause = ({ last, anyRunning }: PauseProps) => {
  const quiet = useQuiet(last);
  const paused =
    last === undefined ||
    last._tag === "ProcessEnded" ||
    last._tag === "GenerationEnded" ||
    last._tag === "Generation" ||
    last._tag === "Compaction" ||
    last._tag === "FreshContext" ||
    (last._tag === "Image" && last.state._tag !== "Generating") ||
    last._tag === "Page" ||
    last._tag === "Subagent" ||
    last._tag === "Questions" ||
    ((last._tag === "Text" || isSetup(last)) && quiet);
  return paused && !anyRunning ? <ThinkingActivity /> : null;
};

interface ReplyRenderers extends TextRenderers {
  readonly renderImage?: RenderImage | undefined;
  readonly renderPage?: RenderPage | undefined;
  readonly renderProcessEnded?: ((part: ProcessEndedPart) => ReactNode) | undefined;
  readonly renderGeneration?: ((part: Generation) => ReactNode) | undefined;
  readonly continueAction?: ReactNode;
}

interface PartProps extends ReplyRenderers {
  readonly id: string;
  readonly part: Content;
  readonly streaming: boolean;
}

const ReplyPart = ({
  id,
  part,
  streaming,
  renderLink,
  renderEmbed,
  renderImage,
  renderPage,
  renderProcessEnded,
  renderGeneration,
  continueAction,
}: PartProps) => {
  switch (part._tag) {
    case "Text":
      return (
        <TextPart
          text={part.text}
          streaming={streaming}
          renderLink={renderLink}
          renderEmbed={renderEmbed}
          className={cn(MESSAGE_TEXT, "chat-text [&>pre]:-mx-chat-gutter [&>pre>code]:pl-chat-gutter")}
        />
      );
    case "Image":
      return renderImage?.(part.state);
    case "Page":
      return renderPage?.(part);
    case "ProcessEnded":
      return renderProcessEnded?.(part);
    case "Generation":
      return renderGeneration?.(part);
    case "GenerationEnded":
      return <GenerationEndedLine part={part} />;
    case "PullRequestMerged":
      return <PullRequestMergedLine part={part} />;
    case "Questions":
      return <QuestionsLine part={part} />;
    case "Compaction":
      return <Compaction id={id} part={part} />;
    case "FreshContext":
      return <FreshContext id={id} status={part.status} />;
    case "Stopped":
      return <p className="text-sm text-subtle">Stopped</p>;
    case "Interrupted":
      return (
        <div className="flex items-center gap-2 text-sm text-subtle">
          Interrupted
          {continueAction}
        </div>
      );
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
  const nested = nestSteps(shown);
  const blocks = blocksOf(nested);
  const anyRunning = shown.some(
    (part) =>
      isToolUnfinished(part) ||
      isAskingQuestions(part) ||
      isSubagentRunning(part) ||
      isCreatingPage(part) ||
      isCompacting(part) ||
      isStartingFresh(part),
  );
  return (
    <div className="flex flex-col gap-chat-block">
      {blocks.map((block) => {
        const active = pending && block === blocks.at(-1);
        switch (block._tag) {
          case "Setup":
            return (
              <StepTimeline
                key={block.start}
                id={`${id}-${block.start}`}
                steps={block.steps}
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
          case "Subagents":
            return (
              <SubagentList
                key={block.start}
                id={`${id}-${block.start}`}
                subagents={block.subagents}
                renderLink={renderers.renderLink}
              />
            );
          case "Content":
            return (
              <ReplyPart
                key={block.start}
                id={`${id}-${block.start}`}
                part={block.part}
                streaming={active}
                {...renderers}
              />
            );
        }
      })}
      {pending ? <Pause last={nested.at(-1)} anyRunning={anyRunning} /> : null}
    </div>
  );
};

interface QuestionProps extends Pick<ReplyRenderers, "renderLink"> {
  readonly linkGroups: LinkGroups | undefined;
  readonly parts: ReadonlyArray<MessagePart>;
  readonly queued: boolean;
  readonly images: ReactNode;
  readonly actions: ReactNode;
}

const Question = ({ parts, queued, images, actions, renderLink, linkGroups }: QuestionProps) => {
  const text = textOf(parts);
  return (
    <div className="group/message flex flex-col items-end gap-1">
      {images ? (
        <div className={cn("max-w-[80%] transition-opacity not-last:mb-1", queued && "opacity-60")}>
          {images}
        </div>
      ) : null}
      {text === "" ? null : (
        <Markdown
          value={text}
          renderLink={renderLink}
          linkGroups={linkGroups}
          renderCodeAction={renderCopyCodeButton}
          className={cn(
            MESSAGE_TEXT,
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
  readonly linkGroups?: LinkGroups | undefined;
}

export const Message = ({
  id,
  role,
  parts,
  pending = false,
  queued = false,
  images,
  actions,
  linkGroups,
  renderLink = renderReference,
  ...renderers
}: MessageProps) =>
  role === "user" ? (
    <Question
      parts={parts}
      queued={queued}
      images={images}
      actions={actions}
      renderLink={renderLink}
      linkGroups={linkGroups}
    />
  ) : (
    <div className="group/message flex flex-col gap-1">
      <Reply id={id} parts={parts} pending={pending} renderLink={renderLink} {...renderers} />
      {actions ? <div className="-ml-1">{actions}</div> : null}
    </div>
  );
