import type { EntryRef } from "@starlight/client";
import { MarkdownEditor, type MarkdownEditorProps } from "@starlight/markdown/editor";
import { useFind } from "#renderer/features/editor/find.tsx";
import { useSlashCommands } from "#renderer/features/editor/slash-commands.tsx";
import { useFollowLink } from "#renderer/features/references/use-follow-link.ts";
import { useMentions } from "#renderer/features/references/use-mentions.tsx";
import { useEmbeds } from "./embeds.tsx";

const PLACEHOLDER = "Start writing, or type / for commands…";

interface Props extends Omit<MarkdownEditorProps, "extensions" | "variant" | "placeholder" | "onFollowLink"> {
  readonly projectId: string;
  readonly file: EntryRef;
}

export const DocumentEditor = ({ projectId, file, ...props }: Props) => {
  const slash = useSlashCommands();
  const base = { _tag: "File", ref: file } as const;
  const mentions = useMentions({ projectId, relativeTo: base });
  const embeds = useEmbeds(base);
  const find = useFind();
  const followLink = useFollowLink(base);
  return (
    <>
      {find.element}
      <MarkdownEditor
        {...props}
        placeholder={PLACEHOLDER}
        extensions={[slash.extension, mentions.extension, embeds.extension, find.extension]}
        onFollowLink={followLink}
      />
      {slash.element}
      {mentions.element}
      {embeds.element}
    </>
  );
};
