export interface Conversion {
  readonly image: Blob;
  readonly options: ImageEncodeOptions;
  readonly maxEdge: number;
  readonly onlyIfLarger: boolean;
}

export interface ConversionRequest extends Conversion {
  readonly port: MessagePort;
}

const OPAQUE_TYPES = new Set(["image/jpeg"]);

const BACKDROP = "white";

export type ConversionReply = { readonly converted: Blob | null } | { readonly error: unknown };

const convert = async ({ image, options, maxEdge, onlyIfLarger }: Conversion) => {
  const bitmap = await createImageBitmap(image);
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && onlyIfLarger) return null;
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(bitmap.width * scale)),
      Math.max(1, Math.round(bitmap.height * scale)),
    );
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Can’t convert this image.");
    context.imageSmoothingQuality = "high";
    if (OPAQUE_TYPES.has(options.type ?? "")) {
      context.fillStyle = BACKDROP;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await canvas.convertToBlob(options);
  } finally {
    bitmap.close();
  }
};

self.onmessage = ({ data: { port, ...conversion } }: MessageEvent<ConversionRequest>) =>
  convert(conversion).then(
    (converted) => port.postMessage({ converted } satisfies ConversionReply),
    (error: unknown) => port.postMessage({ error } satisfies ConversionReply),
  );
