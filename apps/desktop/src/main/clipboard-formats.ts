import type { PageFormat } from "@starlight/contracts";
import { clipboard, ClipboardItem } from "electron";

const PDF_MIME_TYPE = "application/pdf";

const PDF_FORMATS: Partial<Record<NodeJS.Platform, ReadonlyArray<string>>> = {
  darwin: ["com.adobe.pdf"],
  win32: ["Portable Document Format", PDF_MIME_TYPE],
};

const CLIPBOARD_TYPES: Record<PageFormat, ReadonlyArray<string>> = {
  png: ["image/png"],
  pdf: (PDF_FORMATS[process.platform] ?? [PDF_MIME_TYPE]).map(
    (format) => `electron application/osclipboard;format="${format}"`,
  ),
};

export const writeClipboard = (format: PageFormat, content: Uint8Array<ArrayBuffer>) => {
  const blob = new Blob([content]);
  return clipboard.write([
    new ClipboardItem(Object.fromEntries(CLIPBOARD_TYPES[format].map((type) => [type, blob]))),
  ]);
};
