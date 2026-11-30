const measure = async (image: Blob) => {
  const element = new Image();
  element.src = URL.createObjectURL(image);
  try {
    await new Promise((resolve, reject) => {
      element.onload = resolve;
      element.onerror = reject;
    });
    return { width: element.naturalWidth, height: element.naturalHeight };
  } finally {
    URL.revokeObjectURL(element.src);
  }
};

export const longestEdgeOf = async (image: Blob) => {
  const { width, height } = await measure(image);
  return Math.max(width, height);
};

export const convertImage = async (image: Blob, options: ImageEncodeOptions, maxEdge = Infinity) => {
  const { width, height } = await measure(image);
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const resizeWidth = Math.max(1, Math.round(width * scale));
  const resizeHeight = Math.max(1, Math.round(height * scale));
  const canvas = new OffscreenCanvas(resizeWidth, resizeHeight);
  const context = canvas.getContext("bitmaprenderer");
  if (!context) throw new Error("Can’t convert this image.");
  context.transferFromImageBitmap(
    await createImageBitmap(image, { resizeWidth, resizeHeight, resizeQuality: "high" }),
  );
  return canvas.convertToBlob(options);
};
