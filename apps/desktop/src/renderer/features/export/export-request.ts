import type { EntryRef } from "@starlight/client";
import { createStore } from "@starlight/store";
import type { ExportFormats } from "./export-formats.ts";

export interface ExportRequest {
  readonly projectId: string;
  readonly name: string;
  readonly directory: EntryRef | null;
  readonly formats: ExportFormats;
}

export const exportRequest = createStore<ExportRequest | null>(null);

export const closeExport = (request: ExportRequest) => {
  if (exportRequest.get() === request) exportRequest.set(null);
};
