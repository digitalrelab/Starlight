import { entryName, type EntryRef, relativeUrlOf } from "@starlight/client";
import { type EditorHandle, insertEmbedsLater } from "@starlight/markdown/editor";
import { toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { IMAGE_TOO_LARGE, isWithinImageLimit } from "#renderer/lib/image-limit.ts";
import { isPicture, mediaPresentationOf } from "./presentation.ts";

const isImage = ({ name }: File) => isPicture(mediaPresentationOf(name));

const pastedName = ({ name }: File) => `Image${splitName({ name, kind: "file" }).extension}`;

export const usePasteImages = (projectId: string, directory: EntryRef) => {
  const { mutations } = useStarlight();
  const editor = useRef<EditorHandle>(null);
  const { mutateAsync } = useMutation({
    ...mutations.addFile(projectId, directory),
    meta: { failure: "Couldn’t save the image" },
  });

  const save = async (images: ReadonlyArray<File>) => {
    const saves = await Promise.allSettled(
      images.map((image) => mutateAsync({ name: pastedName(image), content: image })),
    );
    return saves.flatMap((saved) =>
      saved.status === "fulfilled" ? [relativeUrlOf(entryName(saved.value))] : [],
    );
  };

  const paste = (files: ReadonlyArray<File>) => {
    const images = files.filter(isImage);
    if (images.length < files.length)
      toastFailure("Only images can be pasted", "Other files weren’t added to the document.");
    const allowed = images.filter(isWithinImageLimit);
    if (allowed.length < images.length) toastFailure("Image too large", IMAGE_TOO_LARGE);
    if (editor.current && allowed.length > 0) insertEmbedsLater(editor.current, save(allowed));
  };

  return { editor, paste };
};
