import { MarkdownPreview, openLinkAsText, type RenderLink } from "@starlight/markdown";
import { memo } from "react";
import { THINKING } from "./activity.tsx";
import { StepLabel, StepLine, StepToggle } from "./step-line.tsx";
import { TextPart } from "./text-part.tsx";

interface Props {
  readonly id: string;
  readonly text: string;
  readonly streaming: boolean;
  readonly renderLink: RenderLink;
}

export const ThoughtLine = memo(({ id, text, streaming, renderLink }: Props) => (
  <StepToggle
    id={id}
    line={
      <StepLine look={THINKING}>
        <StepLabel running={streaming}>{streaming ? "Thinking" : "Thought"}</StepLabel>
        <MarkdownPreview
          value={streaming ? openLinkAsText(text) : text}
          className="truncate group-data-[panel-open]/toggle:hidden **:[font:inherit]"
        />
      </StepLine>
    }
  >
    <div className="mt-1 ml-step-indent text-subtle">
      <TextPart text={text} streaming={streaming} renderLink={renderLink} />
    </div>
  </StepToggle>
));
