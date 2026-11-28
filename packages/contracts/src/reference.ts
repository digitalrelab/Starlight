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

const SCHEME = "starchive:";
const ANY_SCHEME = /^[a-z][a-z\d+.-]*:/i;
const REFERENCE_URL = /^starchive:(?:entry\/([^/]+)\/(.+)|chat\/([^/]+))$/;
const decodeReference = Schema.decodeUnknownOption(Reference);

const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return undefined;
  }
};

const encodeSegment = (segment: string) =>
  encodeURIComponent(segment).replace(/[()]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);

export const pathUrl = (path: string) => path.split("/").map(encodeSegment).join("/");

export const pathOfUrl = (url: string) =>
  url === "" || url.startsWith("/") || ANY_SCHEME.test(url) ? undefined : decode(url);

export const referenceUrl = (reference: Reference) =>
  reference._tag === "Entry"
    ? `${SCHEME}entry/${encodeSegment(reference.ref.source)}/${pathUrl(reference.ref.id)}`
    : `${SCHEME}chat/${encodeSegment(reference.id)}`;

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
