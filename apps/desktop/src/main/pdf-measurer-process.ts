import { open } from "node:fs/promises";
import type { Dimensions } from "@starlight/contracts";
import { readRange } from "@starlight/host/read-range";
import { getResolvedPDFJS } from "unpdf";

const HEAD_BYTES = 2 ** 16;

const { getDocument, PDFDataRangeTransport, VerbosityLevel } = await getResolvedPDFJS();

const measure = async (path: string): Promise<Dimensions> => {
  const file = await open(path);
  try {
    const { size } = await file.stat();
    const range = new PDFDataRangeTransport(size, await readRange(file, 0, Math.min(HEAD_BYTES, size)));
    range.requestDataRange = async (begin: number, end: number) =>
      range.onDataRange(begin, await readRange(file, begin, end - begin));
    const task = getDocument({
      range,
      disableAutoFetch: true,
      disableStream: true,
      verbosity: VerbosityLevel.ERRORS,
    });
    try {
      const page = await (await task.promise).getPage(1);
      const { width, height } = page.getViewport({ scale: 1 });
      return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
    } finally {
      await task.destroy();
    }
  } finally {
    await file.close();
  }
};

process.parentPort.on("message", async ({ data }) => {
  process.parentPort.postMessage(await measure(data).catch(() => null));
});
