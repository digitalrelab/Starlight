import type { EntryRef, FileId, PageRequest } from "@starlight/client";
import { createStore } from "@starlight/store";

export interface ChatFile {
  readonly chatId: string;
  readonly file: FileId;
}

export interface ExportRequest {
  readonly projectId: string;
  readonly name: string;
  readonly directory: EntryRef | null;
  readonly page: Omit<PageRequest, "format">;
  readonly chatFile: ChatFile | null;
}

export const exportRequest = createStore<ExportRequest | null>(null);

export const closeExport = (request: ExportRequest) => {
  if (exportRequest.get() === request) exportRequest.set(null);
};
