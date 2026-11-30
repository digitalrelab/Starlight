import { entryName, type EntryRef, relativeUrlOf } from "@starlight/client";
import { type EditorHandle, insertEmbedsLater } from "@starlight/markdown/editor";
import { toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { IMAGE_TOO_LARGE, isWithinImageLimit } from "#renderer/lib/image-limit.ts";
import { mapConcurrently } from "#renderer/lib/map-concurrently.ts";
import { pathOf } from "#renderer/lib/path-of.ts";
import { isPicture, mediaPresentationOf } from "./presentation.ts";

const CONCURRENCY = 3;
const NOT_ON_DISK = "Save it to disk first, then add it again.";

const imageName = ({ name }: File) => `Image${splitName({ name, kind: "file" }).extension}`;

export const useEmbedFiles = (projectId: string, directory: EntryRef) => {
  const { mutations } = useStarlight();
  const editor = useRef<EditorHandle>(null);
  const { mutateAsync: addFile } = useMutation(mutations.addFile(projectId, directory));
  const { mutateAsync: importFile } = useMutation(mutations.importFile(projectId, directory));

  const add = async (file: File) => {
    const path = pathOf(file);
    if (path !== "") return importFile(path);
    if (!isPicture(mediaPresentationOf(file.name))) throw new Error(NOT_ON_DISK);
    if (!isWithinImageLimit(file)) throw new Error(IMAGE_TOO_LARGE);
    return entryName(await addFile({ name: imageName(file), content: file }));
  };

  const urlsOf = (file: File) =>
    add(file).then(
      (path) => [relativeUrlOf(path)],
      (error: Error) => {
        toastFailure("Couldn’t add the file", error.message);
        return [];
      },
    );

  const embed = (files: ReadonlyArray<File>) => {
    if (!editor.current) return;
    const urls = mapConcurrently(files, CONCURRENCY, urlsOf).then((added) => added.flat());
    insertEmbedsLater(editor.current, urls);
  };

  return { editor, embed };
};
