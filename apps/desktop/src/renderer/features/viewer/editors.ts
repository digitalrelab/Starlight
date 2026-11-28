import { lazy } from "react";

export const loadDocumentEditor = () => import("./document-editor.tsx");

export const loadCodeEditor = () => import("./code-file-editor.tsx");

export const DocumentEditor = lazy(() =>
  loadDocumentEditor().then(({ DocumentEditor }) => ({ default: DocumentEditor })),
);

export const CodeEditor = lazy(() =>
  loadCodeEditor().then(({ CodeFileEditor }) => ({ default: CodeFileEditor })),
);
