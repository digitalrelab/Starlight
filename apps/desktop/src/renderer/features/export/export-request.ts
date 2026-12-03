import type { EntryRef, FileId, PageRequest } from "@starlight/client";
import { createStore } from "@starlight/store";

export interface ChatFile {
  readonly chatId: string;
  readonly file: FileId;
}

type ImageType = "image/png" | "image/jpeg";

interface Labeled {
  readonly label: string;
  readonly extension: string;
}

export type ExportFormat =
  | (Labeled & { readonly _tag: "Rendered"; readonly page: PageRequest })
  | (Labeled & { readonly _tag: "PageSource"; readonly chatFile: ChatFile })
  | (Labeled & { readonly _tag: "Image"; readonly chatFile: ChatFile; readonly type: ImageType });

export interface ExportRequest {
  readonly projectId: string;
  readonly name: string;
  readonly directory: EntryRef | null;
  readonly formats: readonly [ExportFormat, ...ReadonlyArray<ExportFormat>];
}

export const pageFormats = (
  page: Omit<PageRequest, "format">,
  chatFile: ChatFile | null,
): ExportRequest["formats"] => [
  { _tag: "Rendered", label: "Image", extension: "png", page: { ...page, format: "png" } },
  { _tag: "Rendered", label: "PDF", extension: "pdf", page: { ...page, format: "pdf" } },
  ...(chatFile ? [{ _tag: "PageSource" as const, label: "HTML", extension: "html", chatFile }] : []),
];

export const imageFormats = (chatFile: ChatFile): ExportRequest["formats"] => [
  { _tag: "Image", label: "PNG", extension: "png", type: "image/png", chatFile },
  { _tag: "Image", label: "JPEG", extension: "jpg", type: "image/jpeg", chatFile },
];

export const exportRequest = createStore<ExportRequest | null>(null);

export const closeExport = (request: ExportRequest) => {
  if (exportRequest.get() === request) exportRequest.set(null);
};
