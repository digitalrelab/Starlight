import {
  ChatId,
  type Entry,
  EntryId,
  EntryRef,
  type FileSource,
  type LinkTarget,
  linkTargetOf,
  type LocatedEntry,
  type Reference,
  SourceId,
} from "@starlight/contracts";

export const entryRef = (source: string, id: string): EntryRef =>
  EntryRef.make({ source: SourceId.make(source), id: EntryId.make(id) });

export const entryReference = (ref: EntryRef): Reference => ({ _tag: "Entry", ref });

export const chatReference = (id: string): Reference => ({ _tag: "Chat", id: ChatId.make(id) });

export const entryKey = (ref: EntryRef) => JSON.stringify([ref.source, ref.id]);

export const entryRefOf = (key: string): EntryRef | null => {
  try {
    const [source, id, ...rest]: ReadonlyArray<unknown> = JSON.parse(key);
    return typeof source === "string" && typeof id === "string" && rest.length === 0
      ? entryRef(source, id)
      : null;
  } catch {
    return null;
  }
};

export const stableKey = ({ fileId, ref }: Pick<Entry, "fileId" | "ref">) => fileId ?? entryKey(ref);

export type LinkBase =
  | { readonly _tag: "File"; readonly ref: EntryRef }
  | { readonly _tag: "Project"; readonly id: string };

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
