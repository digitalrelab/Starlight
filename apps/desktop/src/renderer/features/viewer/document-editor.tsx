import type { EntryRef } from "@starlight/client";
import { type EditorHandle, MarkdownEditor, type MarkdownEditorProps } from "@starlight/markdown/editor";
import { useRef } from "react";
import { useFind } from "#renderer/features/editor/find.tsx";
import { useSlashCommands } from "#renderer/features/editor/slash-commands.tsx";
import { useFollowLink } from "#renderer/features/references/use-follow-link.ts";
import { useMentions } from "#renderer/features/references/use-mentions.tsx";
import { useEditorSelectionBar } from "#renderer/features/selection/editor-selection-bar.tsx";
import { useEmbedPicker } from "./embed-picker.tsx";
import { useEmbeds } from "./embeds.tsx";
import { useEmbedFiles } from "./use-embed-files.ts";
import { usePasteMessage } from "./use-paste-message.ts";

const PLACEHOLDER = "Start writing, or type / for commands…";

interface Props extends Omit<
  MarkdownEditorProps,
  | "ref"
  | "extensions"
  | "variant"
  | "placeholder"
  | "onFollowLink"
  | "onPasteData"
  | "onPasteFiles"
  | "onDropFiles"
> {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly file: EntryRef;
}

export const DocumentEditor = ({ projectId, directory, file, ...props }: Props) => {
  const editor = useRef<EditorHandle>(null);
  const slash = useSlashCommands();
  const base = { _tag: "File", ref: file } as const;
  const mentions = useMentions({ projectId, relativeTo: base }, { linkBase: base, hasCards: true });
  const embeds = useEmbeds(base, props.editable ?? true);
  const embedPicker = useEmbedPicker({ projectId, directory, file });
  const embed = useEmbedFiles(projectId, directory, editor);
  const pasteMessage = usePasteMessage(projectId, directory, editor);
  const find = useFind();
  const selectionBar = useEditorSelectionBar(projectId, file);
  const followLink = useFollowLink(base);
  return (
    <>
      {find.element}
      <MarkdownEditor
        {...props}
        ref={editor}
        placeholder={PLACEHOLDER}
        extensions={[
          slash.extension,
          mentions.extension,
          embeds.extension,
          embedPicker.extension,
          find.extension,
          selectionBar.extension,
        ]}
        onFollowLink={followLink}
        onPasteData={pasteMessage}
        onPasteFiles={embed}
        onDropFiles={embed}
      />
      {slash.element}
      {mentions.element}
      {embeds.element}
      {embedPicker.element}
      {selectionBar.element}
    </>
  );
};
