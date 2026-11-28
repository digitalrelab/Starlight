import { lazy } from "react";

export const loadPdfViewer = () => import("@starlight/pdf-viewer");

export const PdfViewer = lazy(() => loadPdfViewer().then(({ PdfViewer }) => ({ default: PdfViewer })));
