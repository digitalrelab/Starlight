import { Option, Schema } from "effect";
import { ChatId } from "./chat.ts";
import { EntryKind } from "./entry.ts";
import { EntryRef, ProjectId } from "./ids.ts";
import { FileToken } from "./media.ts";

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
const UNSAFE_IN_URL = /[\t\n\r ()<>%#?\\]/g;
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

export const relativePathOf = (url: string) => {
  if (ANY_SCHEME.test(url) || url.startsWith("/")) return undefined;
  const [path = ""] = url.split(/[?#]/, 1);
  return path === "" ? undefined : (decode(path) ?? path);
};

export const referenceUrl = (reference: Reference) =>
  reference._tag === "Entry"
    ? `${SCHEME}entry/${encodeURIComponent(reference.ref.source)}/${encodePath(reference.ref.id)}`
    : `${SCHEME}chat/${encodeURIComponent(reference.id)}`;

export const referenceOf = (url: string): Reference | undefined => {
  const [, source, id, chat] = REFERENCE_URL.exec(url) ?? [];
  const candidate =
    source !== undefined && id !== undefined
      ? { _tag: "Entry", ref: { source: decode(source), id: decode(id) } }
      : chat !== undefined
        ? { _tag: "Chat", id: decode(chat) }
        : undefined;
  return Option.getOrUndefined(decodeReference(candidate));
};

export const EntryLocation = Schema.Struct({
  name: Schema.String,
  kind: EntryKind,
  project: Schema.NullOr(ProjectId),
  directory: EntryRef,
  token: Schema.NullOr(FileToken),
});
export type EntryLocation = typeof EntryLocation.Type;

export type LinkTarget = Reference | { readonly _tag: "Path"; readonly path: string };

export const linkTargetOf = (url: string): LinkTarget | undefined => {
  const reference = referenceOf(url);
  if (reference) return reference;
  const path = relativePathOf(url);
  return path === undefined ? undefined : { _tag: "Path", path };
};
