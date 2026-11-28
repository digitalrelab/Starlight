import { EntryId, EntryRef, SourceId } from "@starlight/contracts";

export const entryRef = (source: string, id: string): EntryRef =>
  EntryRef.make({ source: SourceId.make(source), id: EntryId.make(id) });

export const entryKey = (ref: EntryRef) => JSON.stringify([ref.source, ref.id]);

export type LinkBase =
  | { readonly _tag: "File"; readonly ref: EntryRef }
  | { readonly _tag: "Project"; readonly id: string };

export const linkBaseKey = (base: LinkBase) =>
  base._tag === "File" ? entryKey(base.ref) : JSON.stringify([base.id]);
