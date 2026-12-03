import type { FileId, FileSource, PageSource } from "@starlight/client";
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
  | (Labeled & { readonly _tag: "Rendered"; readonly source: PageSource; readonly format: "png" | "pdf" })
  | (Labeled & { readonly _tag: "ChatHtml"; readonly chatFile: ChatFile })
  | (Labeled & { readonly _tag: "Markup"; readonly html: string })
  | (Labeled & { readonly _tag: "Image"; readonly chatFile: ChatFile; readonly type: ImageType });

export type ExportFormats = readonly [ExportFormat, ...ReadonlyArray<ExportFormat>];

const HTML = { label: "HTML", extension: "html", icon: CodeIcon } as const;

const renderedFormats = (source: PageSource): ExportFormats => [
  { _tag: "Rendered", label: "Image", extension: "png", icon: ImageIcon, source, format: "png" },
  { _tag: "Rendered", label: "PDF", extension: "pdf", icon: DocumentIcon, source, format: "pdf" },
];

type Token = FileSource["token"];

export const chatPageFormats = (token: Token, chatFile: ChatFile): ExportFormats => [
  ...renderedFormats({ _tag: "ChatPage", token }),
  { _tag: "ChatHtml", ...HTML, chatFile },
];

export const projectPageFormats = (token: Token) => renderedFormats({ _tag: "ProjectPage", token });

export const documentFormats = (token: Token, html: string): ExportFormats => [
  ...renderedFormats({ _tag: "Document", token, html }),
  { _tag: "Markup", ...HTML, html },
];

export const imageFormats = (chatFile: ChatFile): ExportFormats => [
  { _tag: "Image", label: "PNG", extension: "png", icon: ImageIcon, type: "image/png", chatFile },
  { _tag: "Image", label: "JPEG", extension: "jpg", icon: ImageIcon, type: "image/jpeg", chatFile },
];
