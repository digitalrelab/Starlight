import type { Conversion, ConversionRequest } from "./convert-image-worker.ts";

type Reply = { readonly converted: Blob | null } | { readonly error: unknown };

let shared: Worker | undefined;

const openWorker = () => {
  const worker = new Worker(new URL("./convert-image-worker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("error", () => {
    shared = undefined;
  });
  return worker;
};

const request = (conversion: Conversion) =>
  new Promise<Blob | null>((resolve, reject) => {
    const worker = (shared ??= openWorker());
    const { port1, port2 } = new MessageChannel();
    const finished = new AbortController();
    const { signal } = finished;
    worker.addEventListener("error", () => reject(new Error("Can’t convert this image.")), { signal });
    port1.onmessage = ({ data }: MessageEvent<Reply>) => {
      finished.abort();
      port1.close();
      if ("error" in data) reject(data.error);
      else resolve(data.converted);
    };
    worker.postMessage({ ...conversion, port: port2 } satisfies ConversionRequest, [port2]);
  });

export const shrinkImage = (image: Blob, options: ImageEncodeOptions, maxEdge: number) =>
  request({ image, options, maxEdge, onlyIfLarger: true });

export const convertImage = async (image: Blob, options: ImageEncodeOptions, maxEdge = Infinity) => {
  const converted = await request({ image, options, maxEdge, onlyIfLarger: false });
  if (!converted) throw new Error("Can’t convert this image.");
  return converted;
};
