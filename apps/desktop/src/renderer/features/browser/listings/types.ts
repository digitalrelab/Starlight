import type { Crumb, Entry, EntryRef, Project } from "@starlight/client";
import type { ReactNode } from "react";
import type { LayoutDefinition } from "#renderer/features/browser/layouts/registry.ts";
import type { SortControl } from "#renderer/features/browser/sorting.ts";
import type { Contents } from "#renderer/features/files/contents.ts";

export interface ListingProps {
  readonly project: Project;
  readonly directory: EntryRef | null;
  readonly trail: ReadonlyArray<Crumb>;
  readonly name: string;
  readonly file: EntryRef | null;
  readonly initialSelection: EntryRef | null;
  readonly layout: LayoutDefinition;
  readonly sort: SortControl;
  readonly onOpen: (entry: Entry) => void;
  readonly preloadFolder: (folder: EntryRef) => Promise<unknown>;
  readonly renderViewer: (contents: Contents) => ReactNode;
}
