export const HUES = ["#f6c246", "#f59659", "#f37063", "#f35698", "#cd50f0", "#8c79ef", "#5d98f0", "#44c2e5"];

const channels = (hex: string) => [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

export const colorAt = (colors: ReadonlyArray<string>, position: number) => {
  const scaled = Math.min(Math.max(position, 0), 1) * (colors.length - 1);
  const index = Math.min(Math.floor(scaled), colors.length - 2);
  const from = channels(colors[index] ?? "#000000");
  const to = channels(colors[index + 1] ?? "#000000");
  const mixed = from.map((value, channel) =>
    Math.round(value + ((to[channel] ?? 0) - value) * (scaled - index)),
  );
  return `rgb(${mixed.join(" ")})`;
};
