const PDF_MIME_TYPE = "application/pdf";

const PDF_FORMATS: Partial<Record<NodeJS.Platform, ReadonlyArray<string>>> = {
  darwin: ["com.adobe.pdf"],
  win32: ["Portable Document Format", PDF_MIME_TYPE],
};

export const PDF_CLIPBOARD_TYPES = (PDF_FORMATS[process.platform] ?? [PDF_MIME_TYPE]).map(
  (format) => `electron application/osclipboard;format="${format}"`,
);
