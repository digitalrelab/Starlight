import { type Entry, type EntryRef, entryReference } from "@starlight/client";
import { createStore } from "@starlight/store";
import type { ConfirmDialogProps } from "@starlight/ui";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { renameInline } from "#renderer/lib/inline-renames.ts";

export interface RenameRequest {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
}

export interface TrashRequest {
  readonly projectId: string;
  readonly trailOf: TrailOf;
  readonly entries: ReadonlyArray<Entry>;
  readonly finalFocus?: ConfirmDialogProps["finalFocus"];
}

export const renameRequest = createStore<RenameRequest | null>(null);

export const trashRequest = createStore<TrashRequest | null>(null);

export const requestRename = (request: RenameRequest) => {
  if (!renameInline(entryReference(request.entry.ref))) renameRequest.set(request);
};

export const requestTrash = (request: TrashRequest) => {
  if (request.entries.length > 0) trashRequest.set(request);
};
