export const convertImage = async (image: Blob, options: ImageEncodeOptions, maxEdge = Infinity) => {
  const bitmap = await createImageBitmap(image);
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(bitmap.width * scale)),
      Math.max(1, Math.round(bitmap.height * scale)),
    );
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Can’t convert this image.");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await canvas.convertToBlob(options);
  } finally {
    bitmap.close();
  }
};
