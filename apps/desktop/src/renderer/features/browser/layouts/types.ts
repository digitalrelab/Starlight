import type { Entry } from "@starlight/client";
import type { Contents } from "#renderer/features/files/contents.ts";
import type { ReadScope } from "#renderer/features/browser/moving/transfer.ts";
import type { SortControl } from "#renderer/features/browser/sorting.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";
import type { NamingSlot } from "./naming-slot.ts";

export interface LayoutProps {
  readonly contents: Contents;
  readonly sort: SortControl;
  readonly selection: SelectionStore;
  readonly naming: NamingSlot | null;
  readonly scope: ReadScope;
  readonly onHover: (index: number | null) => void;
  readonly onOpen: (entry: Entry) => void;
}
