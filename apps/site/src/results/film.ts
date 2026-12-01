import { HEIGHT, range, svg, WIDTH } from "#results/svg.ts";

const STEP = 20;
const MOUNTAINS = ["#b85f7c", "#93506f", "#6a3560", "#37183f"];

const mountains = (color: string, layer: number) => {
  const ridge = range(WIDTH / STEP + 1).map((step) => {
    const distance = (step * STEP + layer * 110) / HEIGHT;
    const shape =
      Math.sin(distance * 2.6 + layer * 2) +
      0.5 * Math.sin(distance * 6.1 + layer * 4) +
      0.2 * Math.sin(distance * 14 + layer);
    return `${step * STEP} ${Math.round(HEIGHT * (0.6 + layer * 0.1 - (0.075 - layer * 0.008) * shape))}`;
  });
  return `<path fill="${color}" d="M0 ${HEIGHT}L${ridge.join("L")}L${WIDTH} ${HEIGHT}z"/>`;
};

export const film = () =>
  svg(
    `<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#6f3b7c"/><stop offset=".85" stop-color="#f4a27e"/></linearGradient><radialGradient id="glow"><stop stop-color="#fff0c8" stop-opacity=".9"/><stop offset=".2" stop-color="#ffd696" stop-opacity=".4"/><stop offset="1" stop-color="#ffbe82" stop-opacity="0"/></radialGradient><path fill="url(#sky)" d="M0 0h${WIDTH}v${HEIGHT}H0z"/><circle cx="690" cy="395" r="400" fill="url(#glow)"/><circle cx="690" cy="395" r="48" fill="#fff6dc"/>${MOUNTAINS.map(mountains).join("")}`,
  );
