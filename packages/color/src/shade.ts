import { isNeutral, oklabOf, perceivedDistance } from "./oklab.ts";

const FAMILIES = {
  Red: { Red: "#d42a2a", Burgundy: "#6e1f30", Brick: "#a33a2c" },
  Orange: { Orange: "#ef7f1a", Coral: "#f47c64", Peach: "#f7bf95", Rust: "#a6461e" },
  Yellow: { Yellow: "#f4d02a", Gold: "#d6a419", Mustard: "#b39222" },
  Green: {
    Green: "#3e9a43",
    Lime: "#a8d331",
    Olive: "#6f7330",
    Mint: "#a3e1c1",
    Forest: "#1f4a2c",
    Sage: "#9aac88",
  },
  Blue: {
    Blue: "#2e6bd6",
    Navy: "#1a2a5a",
    "Sky blue": "#8cc6ec",
    Teal: "#1d7a7d",
    Turquoise: "#3cc6c0",
    Denim: "#4a6893",
    Slate: "#6c7d9c",
    Periwinkle: "#8f9be0",
  },
  Purple: {
    Purple: "#7a3aa6",
    Violet: "#6a46d0",
    Lavender: "#b8a5e0",
    Plum: "#66284f",
    Mauve: "#a8869e",
    Orchid: "#c46ee0",
    Indigo: "#4b3c8c",
  },
  Pink: { Pink: "#f08cb4", "Hot pink": "#e33f8f", Magenta: "#c4269c", Rose: "#cf6182", Blush: "#f1c6cb" },
  Brown: {
    Brown: "#7a4a2a",
    Chocolate: "#45291b",
    Tan: "#c7a078",
    Beige: "#dccaa8",
    Khaki: "#b4a679",
    Taupe: "#85786b",
  },
  Black: { Black: "#121212" },
  Gray: { Charcoal: "#383a3d", Gray: "#7f7f7f", Silver: "#c2c3c5" },
  White: { White: "#f6f6f4", Cream: "#f1e8cf" },
};

const NEUTRAL_FAMILIES = new Set<ColorFamily>(["Black", "Gray", "White"]);

export type ColorFamily = keyof typeof FAMILIES;

export const COLOR_FAMILIES = Object.keys(FAMILIES) as ReadonlyArray<ColorFamily>;

export interface Shade {
  readonly name: string;
  readonly family: ColorFamily;
  readonly hex: string;
}

const REFERENCES = COLOR_FAMILIES.flatMap((family) =>
  Object.entries(FAMILIES[family]).map(([name, hex]) => ({
    shade: { name, family, hex } satisfies Shade,
    color: oklabOf(hex),
    neutral: NEUTRAL_FAMILIES.has(family),
  })),
);

export const shadeOf = (hex: string): Shade => {
  const color = oklabOf(hex);
  const candidates = REFERENCES.filter(({ neutral }) => neutral === isNeutral(color));
  return candidates.reduce((nearest, reference) =>
    perceivedDistance(reference.color, color) < perceivedDistance(nearest.color, color) ? reference : nearest,
  ).shade;
};

export const shadeNamed = (name: string): Shade | undefined => {
  const wanted = name.toLowerCase();
  return REFERENCES.find(({ shade }) => shade.name.toLowerCase() === wanted)?.shade;
};

export const familyNamed = (name: string): ColorFamily | undefined => {
  const wanted = name.toLowerCase();
  return COLOR_FAMILIES.find((family) => family.toLowerCase() === wanted);
};
