import { entryName, type EntryRef, relativeUrlOf } from "@starlight/client";
import { type EditorHandle, insertEmbedsLater } from "@starlight/markdown/editor";
import { toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { IMAGE_TOO_LARGE, isWithinImageLimit } from "#renderer/lib/image-limit.ts";
import { pathOf } from "#renderer/lib/path-of.ts";
import { isPicture, mediaPresentationOf } from "./presentation.ts";

const meta = { failure: "Couldn’t add the file" };

const isOnDisk = (file: File) => pathOf(file) !== "";

const isSupported = (file: File) => isOnDisk(file) || isPicture(mediaPresentationOf(file.name));

const isAllowed = (file: File) => isOnDisk(file) || isWithinImageLimit(file);

const imageName = ({ name }: File) => `Image${splitName({ name, kind: "file" }).extension}`;

export const useEmbedFiles = (projectId: string, directory: EntryRef) => {
  const { mutations } = useStarlight();
  const editor = useRef<EditorHandle>(null);
  const { mutateAsync: addFile } = useMutation({ ...mutations.addFile(projectId, directory), meta });
  const { mutateAsync: importFile } = useMutation({ ...mutations.importFile(projectId, directory), meta });

  const add = async (file: File) => {
    const path = pathOf(file);
    return path === ""
      ? entryName(await addFile({ name: imageName(file), content: file }))
      : importFile(path);
  };

  const addAll = async (files: ReadonlyArray<File>) => {
    const added = await Promise.allSettled(files.map(add));
    return added.flatMap((each) => (each.status === "fulfilled" ? [relativeUrlOf(each.value)] : []));
  };

  const embed = (files: ReadonlyArray<File>) => {
    const supported = files.filter(isSupported);
    if (supported.length < files.length)
      toastFailure("Unsupported file", "Save it to disk first, then add it again.");
    const allowed = supported.filter(isAllowed);
    if (allowed.length < supported.length) toastFailure("Image too large", IMAGE_TOO_LARGE);
    if (editor.current && allowed.length > 0) insertEmbedsLater(editor.current, addAll(allowed));
  };

  return { editor, embed };
};
