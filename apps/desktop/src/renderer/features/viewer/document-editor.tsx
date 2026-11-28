import type { EntryRef } from "@starlight/client";
import { MarkdownEditor, type MarkdownEditorProps } from "@starlight/markdown/editor";
import { useSlashCommands } from "#renderer/features/editor/slash-commands.tsx";
import { useFollowLink } from "#renderer/features/references/use-follow-link.ts";
import { useMentions } from "#renderer/features/references/use-mentions.tsx";

interface Props extends Omit<MarkdownEditorProps, "extensions" | "variant" | "onFollowLink"> {
  readonly projectId: string;
  readonly file: EntryRef;
}

export const DocumentEditor = ({ projectId, file, ...props }: Props) => {
  const slash = useSlashCommands();
  const mentions = useMentions({ projectId, relativeTo: file });
  const followLink = useFollowLink(file);
  return (
    <>
      <MarkdownEditor
        {...props}
        extensions={[slash.extension, mentions.extension]}
        onFollowLink={followLink}
      />
      {slash.element}
      {mentions.element}
    </>
  );
};
