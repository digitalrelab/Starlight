import { Markdown, openLinkAsText, type RenderEmbed, type RenderLink } from "@starlight/markdown";
import { cn } from "@starlight/ui";
import { memo } from "react";
import { renderCopyCode } from "#renderer/lib/copy-code-button.tsx";
import { useRevealedText } from "./use-revealed-text.ts";

export interface TextRenderers {
  readonly renderLink: RenderLink;
  readonly renderEmbed?: RenderEmbed | undefined;
}

interface Props extends TextRenderers {
  readonly text: string;
  readonly streaming: boolean;
  readonly className?: string;
}

export const TextPart = memo(({ text, streaming, className, ...renderers }: Props) => {
  const revealed = useRevealedText(text);
  const shown = streaming || revealed.length < text.length ? openLinkAsText(revealed) : revealed;
  return (
    <Markdown
      value={shown}
      {...renderers}
      renderCodeAction={renderCopyCode}
      className={cn("whitespace-pre-line", className)}
    />
  );
});
