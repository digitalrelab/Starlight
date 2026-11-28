import type { EntryRef } from "@starlight/client";
import { MarkdownEditor, type MarkdownEditorProps } from "@starlight/markdown/editor";
import { useSlashCommands } from "#renderer/features/editor/slash-commands.tsx";
import { useFollowLink } from "#renderer/features/references/use-follow-link.ts";

interface Props extends Omit<MarkdownEditorProps, "extensions" | "variant" | "onFollowLink"> {
  readonly file: EntryRef;
}

export const DocumentEditor = ({ file, ...props }: Props) => {
  const slash = useSlashCommands();
  const followLink = useFollowLink(file);
  return (
    <>
      <MarkdownEditor {...props} extensions={slash.extension} onFollowLink={followLink} />
      {slash.element}
    </>
  );
};
