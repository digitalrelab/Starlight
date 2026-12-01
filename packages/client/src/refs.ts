import {
  ChatId,
  type Entry,
  EntryId,
  entryKey,
  EntryRef,
  FileId,
  type FileSource,
  type LinkTarget,
  linkTargetOf,
  type LocatedEntry,
  type Reference,
  SourceId,
} from "@starlight/contracts";
import { Schema } from "effect";

export const isFileId = Schema.is(FileId);

export const isEntryRef = Schema.is(EntryRef);

export const entryRef = (source: string, id: string): EntryRef =>
  EntryRef.make({ source: SourceId.make(source), id: EntryId.make(id) });

export const entryReference = (ref: EntryRef): Reference => ({ _tag: "Entry", ref });

export const chatReference = (id: string): Reference => ({ _tag: "Chat", id: ChatId.make(id) });

export const stableKey = ({ fileId, ref }: Pick<Entry, "fileId" | "ref">) => fileId ?? entryKey(ref);

export type LinkBase =
  | { readonly _tag: "File"; readonly ref: EntryRef }
  | { readonly _tag: "Project"; readonly id: string };

export const projectBase = (id: string): LinkBase => ({ _tag: "Project", id });

export const linkBaseKey = (base: LinkBase) =>
  base._tag === "File" ? entryKey(base.ref) : JSON.stringify([base.id]);

export type EntryTarget = Exclude<LinkTarget, { readonly _tag: "Chat" }>;

export const entryTargetOf = (url: string): EntryTarget | undefined => {
  const target = linkTargetOf(url);
  return target?._tag === "Chat" ? undefined : target;
};

export interface LinkedEntry extends LocatedEntry {
  readonly source: FileSource | null;
}
