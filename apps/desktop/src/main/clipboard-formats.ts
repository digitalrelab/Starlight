const PDF_TYPES: Partial<Record<NodeJS.Platform, string>> = {
  darwin: 'electron application/osclipboard;format="com.adobe.pdf"',
};

export const PDF_CLIPBOARD_TYPE = PDF_TYPES[process.platform] ?? "application/pdf";
