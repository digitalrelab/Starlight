import type { EntryRef } from "@starlight/client";
import { type EditorHandle, insertMarkdownLater } from "@starlight/markdown/editor";
import { useMutation } from "@tanstack/react-query";
import type { RefObject } from "react";
import { copiedMessageIn } from "#renderer/features/messages/copied-message.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const usePasteMessage = (
  projectId: string,
  directory: EntryRef,
  editor: RefObject<EditorHandle | null>,
) => {
  const { mutations } = useStarlight();
  const { mutateAsync: exportMessage } = useMutation({
    ...mutations.exportMessage(projectId, directory),
    meta: { failure: "Couldn’t paste the message" },
  });

  return (data: DataTransfer) => {
    const copied = copiedMessageIn(data);
    if (!copied || !editor.current) return false;
    const markdown = exportMessage(copied.location).then(
      (exported) => exported ?? copied.text,
      () => "",
    );
    insertMarkdownLater(editor.current, markdown);
    return true;
  };
};
