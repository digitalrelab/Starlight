import { type Crumb, entryReference, type EntryRef, referenceUrl, relativeUrlOf } from "@starlight/client";
import { markdownLink } from "@starlight/markdown";

export const entryUrl = (ref: EntryRef, relativePath: string | null) =>
  relativePath === null ? referenceUrl(entryReference(ref)) : relativeUrlOf(relativePath);

export const entryMention = ({ ref, name }: Crumb, relativePath: string | null) =>
  markdownLink(name, entryUrl(ref, relativePath));
