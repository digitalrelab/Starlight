import { Editor, type EditorProps } from "@starlight/editor";
import { cn } from "cn";
import { useEffectEvent, useState } from "react";
import { followingLinks } from "./following.ts";
import { type Variant, variants, writing } from "./writing.ts";

export type { EditorHandle, Suggestion } from "@starlight/editor";
export { INSERTIONS, type Insertion, type InsertionName, insert, insertionMatches } from "./insertions.ts";
export {
  EMBED_CONTROLS,
  EMBED_OPENER,
  embedBlocks,
  type EmbedLink,
  insertEmbed,
  insertEmbedsLater,
  insertMarkdownLater,
  isOnEmbedControls,
} from "./embeds/index.ts";
export type { HostedLink, Hosts } from "./hosted-links.ts";
export { type ActiveMention, createMentionCard } from "./mention-card.ts";
export { insertLink, mentionChips } from "./mentions.ts";
export type { ActivePopup } from "./popup.ts";
export { insertQuote, spacedQuote } from "./quotes.ts";
export { type ActiveSelection, createSelectionBar } from "./selection-bar.ts";
export { type ActiveTrigger, type TriggerSource, type TriggerStore, useTrigger } from "./trigger.ts";

export interface MarkdownEditorProps extends EditorProps {
  readonly variant?: Variant;
  readonly onFollowLink?: (url: string) => void;
}

export const MarkdownEditor = ({
  variant = "document",
  extensions = [],
  className,
  onFollowLink,
  ...props
}: MarkdownEditorProps) => {
  const followed = useEffectEvent((url: string) => onFollowLink?.(url));
  const [following] = useState(() => (onFollowLink ? followingLinks(followed) : []));
  return (
    <Editor
      {...props}
      extensions={[writing, variants[variant], following, extensions]}
      data-variant={variant}
      className={cn("markdown-editor", className)}
    />
  );
};
