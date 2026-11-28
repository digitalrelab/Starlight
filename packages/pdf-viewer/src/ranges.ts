import { PDFDataRangeTransport } from "pdfjs-dist";

const HEAD_BYTES = 2 ** 16;

const readRange = async (url: string, begin: number, end: number, signal: AbortSignal) => {
  const response = await fetch(url, { signal, headers: { range: `bytes=${begin}-${end - 1}` } });
  if (!response.ok) throw new Error(response.statusText);
  return {
    bytes: new Uint8Array(await response.arrayBuffer()),
    total: Number(response.headers.get("content-range")?.split("/").at(-1)),
  };
};

export const openRanges = async (url: string, signal: AbortSignal, onError: (error: unknown) => void) => {
  const head = await readRange(url, 0, HEAD_BYTES, signal);
  const ranges = new PDFDataRangeTransport(head.total, head.bytes);
  ranges.requestDataRange = (begin, end) => {
    readRange(url, begin, end, signal).then(({ bytes }) => ranges.onDataRange(begin, bytes), onError);
  };
  return ranges;
};
