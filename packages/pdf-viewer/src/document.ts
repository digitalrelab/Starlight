import {
  getDocument,
  GlobalWorkerOptions,
  PasswordResponses,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
  PDFWorker,
} from "pdfjs-dist";
import { openRanges } from "./ranges.ts";

const CLOSE_TIMEOUT_MS = 1000;

export interface PdfSource {
  readonly url: string;
  readonly assetsUrl: string;
  readonly password: string | undefined;
  readonly onLocked: (unlock: (password: string) => void, rejected: boolean) => void;
}

export interface OpenPdf {
  readonly document: Promise<PDFDocumentProxy>;
  readonly close: () => void;
}

export const openPdf = ({ url, assetsUrl, password, onLocked }: PdfSource): OpenPdf => {
  const closed = new AbortController();
  const parser = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), {
    type: "module",
  });
  const painter = new Worker(new URL("pdfjs-dist/build/pdf.renderer.min.mjs", import.meta.url), {
    type: "module",
  });
  let task: PDFDocumentLoadingTask | undefined;

  const load = async () => {
    const range = await openRanges(url, closed.signal);
    closed.signal.throwIfAborted();
    GlobalWorkerOptions.rendererPorts = [painter];
    task = getDocument({
      range,
      password,
      worker: PDFWorker.create({ port: parser }),
      disableAutoFetch: true,
      disableStream: true,
      useWorkerFetch: true,
      cMapUrl: `${assetsUrl}cmaps/`,
      iccUrl: `${assetsUrl}iccs/`,
      standardFontDataUrl: `${assetsUrl}standard_fonts/`,
      wasmUrl: `${assetsUrl}wasm/`,
    });
    task.onPassword = (unlock: (password: string) => void, reason: number) =>
      onLocked(unlock, reason === PasswordResponses.INCORRECT_PASSWORD);
    return task.promise;
  };

  return {
    document: load(),
    close: () => {
      closed.abort();
      const stop = () => {
        parser.terminate();
        painter.terminate();
      };
      setTimeout(stop, CLOSE_TIMEOUT_MS);
      if (task) task.destroy().then(stop, stop);
      else stop();
    },
  };
};
