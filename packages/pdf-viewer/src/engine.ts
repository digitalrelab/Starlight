import type { Tally } from "@starlight/ui";
import { AnnotationEditorType, AnnotationMode } from "pdfjs-dist";
import {
  EventBus,
  LinkTarget,
  PDFFindController,
  PDFLinkService,
  PDFViewer,
} from "pdfjs-dist/web/pdf_viewer.mjs";
import { type OpenPdf, openPdf, type PdfSource } from "./document.ts";
import { createFind } from "./find.ts";
import "./pdfjs.css";

const FIT = "auto";
const PINCH_SENSITIVITY = 0.01;
const PINCH_MAX_DELTA = 10;
const PINCH_REDRAW_DELAY_MS = 400;
const SCALE_PRECISION = 0.01;

export type PdfStatus =
  | { readonly kind: "loading" | "ready" | "failed" }
  | { readonly kind: "locked"; readonly rejected: boolean; readonly unlock: (password: string) => void };

export interface PdfPosition {
  readonly page: number;
  readonly pageCount: number;
  readonly scale: number;
}

interface EngineOptions {
  readonly container: HTMLDivElement;
  readonly pages: HTMLDivElement;
  readonly onStatus: (status: PdfStatus) => void;
  readonly onPosition: (position: PdfPosition) => void;
  readonly onTally: (tally: Tally | undefined) => void;
}

export const createEngine = ({ container, pages, onStatus, onPosition, onTally }: EngineOptions) => {
  const lifetime = new AbortController();
  const events = new EventBus();
  const links = new PDFLinkService({ eventBus: events, externalLinkTarget: LinkTarget.BLANK });
  const viewer = new PDFViewer({
    container,
    viewer: pages,
    eventBus: events,
    linkService: links,
    findController: new PDFFindController({ eventBus: events, linkService: links }),
    annotationMode: AnnotationMode.ENABLE,
    annotationEditorMode: AnnotationEditorType.DISABLE,
    enableSelectionRendering: false,
  });
  links.setViewer(viewer);

  let shown: OpenPdf | undefined;
  let place: string | undefined;
  let password: string | undefined;
  let pinch = 1;

  const reportPosition = () =>
    onPosition({
      page: viewer.currentPageNumber,
      pageCount: viewer.pagesCount,
      scale: viewer.currentScale,
    });

  events.on("pagesinit", () => {
    const restored = place;
    viewer.currentScaleValue = FIT;
    if (restored === undefined) container.scrollTop = 0;
    else links.setHash(restored);
    reportPosition();
    onStatus({ kind: "ready" });
  });
  events.on("pagechanging", reportPosition);
  events.on("scalechanging", reportPosition);
  events.on("updateviewarea", ({ location }: { readonly location: { readonly pdfOpenParams: string } }) => {
    place = location.pdfOpenParams.slice(1);
  });

  const find = createFind(events, onTally);

  const refit = new ResizeObserver(() => {
    const { currentScaleValue } = viewer;
    if (currentScaleValue && Number.isNaN(Number(currentScaleValue)))
      viewer.currentScaleValue = currentScaleValue;
    viewer.update();
  });
  refit.observe(container);

  container.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const { left, top } = container.getBoundingClientRect();
      const delta = Math.max(-PINCH_MAX_DELTA, Math.min(PINCH_MAX_DELTA, event.deltaY));
      pinch *= Math.exp(-delta * PINCH_SENSITIVITY);
      const target = viewer.currentScale * pinch;
      viewer.updateScale({
        scaleFactor: pinch,
        origin: [event.clientX - left, event.clientY - top],
        drawingDelay: PINCH_REDRAW_DELAY_MS,
      });
      const remainder = target - viewer.currentScale;
      pinch = Math.abs(remainder) < SCALE_PRECISION ? target / viewer.currentScale : 1;
    },
    { passive: false, signal: lifetime.signal },
  );

  return {
    find,
    open: (source: Pick<PdfSource, "url" | "assetsUrl">) => {
      let cancelled = false;
      const pdf = openPdf({
        ...source,
        password,
        onLocked: (unlock, rejected) => {
          if (cancelled) return;
          onStatus({
            kind: "locked",
            rejected,
            unlock: (typed) => {
              password = typed;
              unlock(typed);
            },
          });
        },
      });
      pdf.document.then(
        (document) => {
          if (cancelled) return;
          viewer.imageResourcesPath = `${source.assetsUrl}web/images/`;
          links.setDocument(document);
          viewer.setDocument(document);
          shown?.close();
          shown = pdf;
        },
        () => {
          if (cancelled) return;
          pdf.close();
          onStatus({ kind: shown ? "ready" : "failed" });
        },
      );
      return () => {
        cancelled = true;
        if (shown !== pdf) pdf.close();
      };
    },
    selectedLine: () => {
      const selection = document.getSelection();
      if (!selection || !pages.contains(selection.anchorNode)) return "";
      const text = selection.toString().trim();
      return text.includes("\n") ? "" : text;
    },
    goToPage: (page: number) => {
      viewer.currentPageNumber = Math.max(1, Math.min(viewer.pagesCount, page));
    },
    zoomIn: () => viewer.increaseScale(),
    zoomOut: () => viewer.decreaseScale(),
    zoomToFit: () => {
      viewer.currentScaleValue = FIT;
    },
    destroy: () => {
      lifetime.abort();
      refit.disconnect();
      viewer.setDocument(null);
      links.setDocument(null);
      shown?.close();
    },
  };
};

export type PdfEngine = ReturnType<typeof createEngine>;
