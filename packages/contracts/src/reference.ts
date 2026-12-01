import { Option, Schema } from "effect";
import { ChatId } from "./chat.ts";
import { EntryRef, ProjectId } from "./ids.ts";

export const Reference = Schema.Union([
  Schema.TaggedStruct("Entry", { ref: EntryRef }),
  Schema.TaggedStruct("Chat", { id: ChatId }),
]);
export type Reference = typeof Reference.Type;

export const LinkBase = Schema.Union([
  Schema.TaggedStruct("File", { ref: EntryRef }),
  Schema.TaggedStruct("Project", { id: ProjectId }),
]);
export type LinkBase = typeof LinkBase.Type;

const SCHEME = "starchive:";
const ANY_SCHEME = /^[a-z][a-z\d+.-]*:/i;
const UNSAFE_IN_URL = /[\t\n\r ()<>%#?\\|`]/g;
const IMAGE_URL = `${SCHEME}image/`;
const IMAGE_REFERENCE = new RegExp(String.raw`\[([^[\]]*)\]\(${IMAGE_URL}([\w-]+)\)( ?)`, "g");
const REFERENCE_URL = /^starchive:(?:entry\/([^/]+)\/(.+)|chat\/([^/]+))$/;
const decodeReference = Schema.decodeUnknownOption(Reference);

const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return undefined;
  }
};

const percentEncode = (char: string) => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`;

const encodePath = (path: string) => path.replace(UNSAFE_IN_URL, percentEncode);

export const relativeUrlOf = (path: string) => {
  const url = encodePath(path);
  return ANY_SCHEME.test(url) ? `./${url}` : url;
};

const relativePathOf = (url: string) => {
  if (ANY_SCHEME.test(url) || url.startsWith("/")) return undefined;
  const [path = ""] = url.split(/[?#]/, 1);
  return path === "" ? undefined : (decode(path) ?? path);
};

export const referenceUrl = (reference: Reference) =>
  reference._tag === "Entry"
    ? `${SCHEME}entry/${encodeURIComponent(reference.ref.source)}/${encodePath(reference.ref.id)}`
    : `${SCHEME}chat/${encodeURIComponent(reference.id)}`;

const referenceOf = (url: string): Reference | undefined => {
  const [, source, id, chat] = REFERENCE_URL.exec(url) ?? [];
  const candidate =
    source !== undefined && id !== undefined
      ? { _tag: "Entry", ref: { source: decode(source), id: decode(id) } }
      : chat !== undefined
        ? { _tag: "Chat", id: decode(chat) }
        : undefined;
  return Option.getOrUndefined(decodeReference(candidate));
};

export type LinkTarget = Reference | { readonly _tag: "Path"; readonly path: string };

export const linkTargetOf = (url: string): LinkTarget | undefined => {
  const reference = referenceOf(url);
  if (reference) return reference;
  const path = relativePathOf(url);
  return path === undefined ? undefined : { _tag: "Path", path };
};

export type EntryTarget = Exclude<LinkTarget, { readonly _tag: "Chat" }>;

export const entryTargetOf = (url: string): EntryTarget | undefined => {
  const target = linkTargetOf(url);
  return target?._tag === "Chat" ? undefined : target;
};

export const imageLabel = (index: number) => `Image ${index + 1}`;

export const imageReferenceUrl = (key: string) => `${IMAGE_URL}${key}`;

export const imageReference = (label: string, key: string) => `[${label}](${imageReferenceUrl(key)})`;

export const sentImageReference = (index: number) => imageReference(imageLabel(index), String(index + 1));

export const imageAt = <Image>(images: ReadonlyArray<Image>, position: string | undefined) =>
  images[Number(position) - 1];

export const imageReferenceKeyOf = (url: string) =>
  url.startsWith(IMAGE_URL) ? url.slice(IMAGE_URL.length) : undefined;

export const replaceImageReferences = (
  text: string,
  replace: (key: string, label: string) => string | null,
) =>
  text.replace(IMAGE_REFERENCE, (_, label: string, key: string, space: string) => {
    const replacement = replace(key, label);
    return replacement === null ? "" : replacement + space;
  });

export const labelImageReferences = (text: string) => replaceImageReferences(text, (_, label) => label);
