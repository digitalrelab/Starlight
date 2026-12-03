import type { FileId, PageRequest } from "@starlight/client";
import { CodeIcon, DocumentIcon, type IconProps, ImageIcon } from "@starlight/icons";

export interface ChatFile {
  readonly chatId: string;
  readonly file: FileId;
}

type ImageType = "image/png" | "image/jpeg";

interface Labeled {
  readonly label: string;
  readonly extension: string;
  readonly icon: IconProps["icon"];
}

export type ExportFormat =
  | (Labeled & { readonly _tag: "Rendered"; readonly page: PageRequest })
  | (Labeled & { readonly _tag: "PageSource"; readonly chatFile: ChatFile })
  | (Labeled & { readonly _tag: "Image"; readonly chatFile: ChatFile; readonly type: ImageType });

export type ExportFormats = readonly [ExportFormat, ...ReadonlyArray<ExportFormat>];

export const pageFormats = (page: Omit<PageRequest, "format">, chatFile: ChatFile | null): ExportFormats => [
  { _tag: "Rendered", label: "Image", extension: "png", icon: ImageIcon, page: { ...page, format: "png" } },
  { _tag: "Rendered", label: "PDF", extension: "pdf", icon: DocumentIcon, page: { ...page, format: "pdf" } },
  ...(chatFile
    ? [{ _tag: "PageSource" as const, label: "HTML", extension: "html", icon: CodeIcon, chatFile }]
    : []),
];

export const imageFormats = (chatFile: ChatFile): ExportFormats => [
  { _tag: "Image", label: "PNG", extension: "png", icon: ImageIcon, type: "image/png", chatFile },
  { _tag: "Image", label: "JPEG", extension: "jpg", icon: ImageIcon, type: "image/jpeg", chatFile },
];
