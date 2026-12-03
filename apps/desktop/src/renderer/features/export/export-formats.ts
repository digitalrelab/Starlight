import type { FileId, PageRequest } from "@starlight/client";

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

export type ExportFormats = readonly [ExportFormat, ...ReadonlyArray<ExportFormat>];

export const pageFormats = (page: Omit<PageRequest, "format">, chatFile: ChatFile | null): ExportFormats => [
  { _tag: "Rendered", label: "Image", extension: "png", page: { ...page, format: "png" } },
  { _tag: "Rendered", label: "PDF", extension: "pdf", page: { ...page, format: "pdf" } },
  ...(chatFile ? [{ _tag: "PageSource" as const, label: "HTML", extension: "html", chatFile }] : []),
];

export const imageFormats = (chatFile: ChatFile): ExportFormats => [
  { _tag: "Image", label: "PNG", extension: "png", type: "image/png", chatFile },
  { _tag: "Image", label: "JPEG", extension: "jpg", type: "image/jpeg", chatFile },
];
