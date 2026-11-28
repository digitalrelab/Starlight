import { lazy } from "react";

export const loadDocumentEditor = () => import("./document-editor.tsx");

export const loadCodeEditor = () => import("@starlight/editor/code");

export const DocumentEditor = lazy(() =>
  loadDocumentEditor().then(({ DocumentEditor }) => ({ default: DocumentEditor })),
);

export const CodeEditor = lazy(() => loadCodeEditor().then(({ CodeEditor }) => ({ default: CodeEditor })));
