import { clamp } from "@starlight/ui";
import type { PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";

const SENSITIVITY = 0.01;
const MAX_DELTA = 10;
const REDRAW_DELAY_MS = 400;
const SCALE_PRECISION = 0.01;

export const enablePinchZoom = (container: HTMLElement, viewer: PDFViewer) => {
  let pending = 1;

  const zoom = (event: WheelEvent) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    const { left, top } = container.getBoundingClientRect();
    const delta = clamp(event.deltaY, -MAX_DELTA, MAX_DELTA);
    pending *= Math.exp(-delta * SENSITIVITY);
    const target = viewer.currentScale * pending;
    viewer.updateScale({
      scaleFactor: pending,
      origin: [event.clientX - left, event.clientY - top],
      drawingDelay: REDRAW_DELAY_MS,
    });
    const remainder = target - viewer.currentScale;
    pending = Math.abs(remainder) < SCALE_PRECISION ? target / viewer.currentScale : 1;
  };

  container.addEventListener("wheel", zoom, { passive: false });
  return () => container.removeEventListener("wheel", zoom);
};
