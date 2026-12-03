import type { EntryRef, FileId, PageRequest } from "@starlight/client";
import { createStore } from "@starlight/store";

export interface ChatFile {
  readonly chatId: string;
  readonly file: FileId;
}

export interface ExportRequest {
  readonly projectId: string;
  readonly name: string;
  readonly folder: EntryRef | null;
  readonly page: Omit<PageRequest, "format">;
  readonly chatFile: ChatFile | null;
}

export const exportRequest = createStore<ExportRequest | null>(null);

export const safeFileName = (name: string) => name.replaceAll(/[/\\\0]/g, "-").trim();
