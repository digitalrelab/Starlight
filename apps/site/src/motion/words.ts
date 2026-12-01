const NARROW = 700;
const FONT_SIZE = 200;
const LINE_HEIGHT = 0.95;
const MAX_WIDTH = 0.94;
const MAX_HEIGHT = 0.92;

export const drawWords = (
  phrases: ReadonlyArray<string>,
  font: string,
  width: number,
  columns: number,
  rows: number,
) => {
  const canvas = new OffscreenCanvas(columns, rows * phrases.length);
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const setSize = (size: number) => {
    context.font = `600 ${size}px ${font}`;
    context.letterSpacing = `${size * -0.04}px`;
  };
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const [index, phrase] of phrases.entries()) {
    const lines = width < NARROW ? phrase.split(" ") : [phrase];
    setSize(FONT_SIZE);
    const widest = Math.max(...lines.map((line) => context.measureText(line).width));
    const size = Math.min(
      (FONT_SIZE * columns * MAX_WIDTH) / widest,
      (rows * MAX_HEIGHT) / (lines.length * LINE_HEIGHT),
    );
    setSize(size);
    for (const [line, text] of lines.entries()) {
      const offset = (line - (lines.length - 1) / 2) * size * LINE_HEIGHT;
      context.fillText(text, columns / 2, rows * (index + 0.5) + offset);
    }
  }
  return canvas;
};
