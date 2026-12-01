export const WIDTH = 1260;
export const HEIGHT = 680;

export type Point = readonly [x: number, y: number];

export const range = (count: number) => Array.from({ length: count }, (_, index) => index);

export const svg = (content: string, width = WIDTH, height = HEIGHT) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`;

export const curve = (points: ReadonlyArray<Point>) =>
  points
    .map(([x, y], index) => {
      const [nextX, nextY] = points[index + 1] ?? [x, y];
      const middle = `${Math.round((x + nextX) / 2)} ${((y + nextY) / 2).toFixed(1)}`;
      return index === 0 ? `M${x} ${y.toFixed(1)}L${middle}` : `Q${x} ${y.toFixed(1)} ${middle}`;
    })
    .join("");
