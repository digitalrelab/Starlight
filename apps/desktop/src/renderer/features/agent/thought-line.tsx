import { MarkdownPreview, openLinkAsText, type RenderLink } from "@starlight/markdown";
import { cn } from "@starlight/ui";
import { THINKING } from "./activity.tsx";
import { StepLine, StepToggle } from "./step-line.tsx";
import { TextPart } from "./text-part.tsx";

interface Props {
  readonly id: string;
  readonly text: string;
  readonly streaming: boolean;
  readonly renderLink: RenderLink;
}

export const ThoughtLine = ({ id, text, streaming, renderLink }: Props) => (
  <StepToggle
    id={id}
    line={
      <StepLine look={THINKING}>
        <span className={cn("shrink-0", streaming ? "shimmer-text" : "text-subtlest")}>
          {streaming ? "Thinking" : "Thought"}
        </span>
        <MarkdownPreview
          value={streaming ? openLinkAsText(text) : text}
          className="truncate group-data-[panel-open]/toggle:hidden **:[font:inherit]"
        />
      </StepLine>
    }
  >
    <div className="mt-1 ml-step-indent chat-step-text text-subtle">
      <TextPart text={text} streaming={streaming} renderLink={renderLink} />
    </div>
  </StepToggle>
);
