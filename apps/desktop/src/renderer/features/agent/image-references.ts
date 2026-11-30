import { imageLabel, imageReference, replaceImageReferences } from "@starlight/client";

export const REMOVED_IMAGE = "Removed image";

export const referencesTo = (added: ReadonlyArray<string>, ids: ReadonlyArray<string>) =>
  added
    .filter((id) => ids.includes(id))
    .map((id) => `${imageReference(imageLabel(ids.indexOf(id)), id)} `)
    .join("");

export const withoutReferencesTo = (text: string, removed: string) =>
  replaceImageReferences(text, (id, label) => (id === removed ? null : imageReference(label, id)));

export const toSentText = (text: string, ids: ReadonlyArray<string>) => {
  if (replaceImageReferences(text, () => null).trim() === "") return "";
  return replaceImageReferences(text, (id) => {
    const index = ids.indexOf(id);
    return index < 0 ? REMOVED_IMAGE : imageReference(imageLabel(index), String(index + 1));
  }).trim();
};

export const toDraftText = (text: string, ids: ReadonlyArray<string>) =>
  replaceImageReferences(text, (position, label) => {
    const id = ids[Number(position) - 1];
    return id === undefined ? label : imageReference(label, id);
  });
