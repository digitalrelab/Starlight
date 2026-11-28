import { cn } from "cn";

const AVATAR_COLORS = [
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "cyan",
  "blue",
  "indigo",
  "purple",
  "pink",
] as const;

const hash = (seed: string) => {
  let h = 0x811c9dc5;
  for (let index = 0; index < seed.length; index += 1) h = Math.imul(h ^ seed.charCodeAt(index), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

const initial = (label: string) =>
  (
    label.match(/[\p{L}\p{N}]/u)?.[0] ?? graphemes.segment(label.trim()).containing(0)?.segment
  )?.toUpperCase();

export interface AvatarProps {
  readonly seed: string;
  readonly label: string;
}

export const Avatar = ({ seed, label }: AvatarProps) => (
  <span
    aria-hidden
    style={{ color: `var(--avatar-${AVATAR_COLORS[hash(seed) % AVATAR_COLORS.length]}-ink)` }}
    className={cn(
      "inline-flex size-4 shrink-0 items-center justify-center squircle text-xs leading-none font-semibold select-none",
      "bg-[color-mix(in_oklab,currentColor_14%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,currentColor_24%,transparent)]",
    )}
  >
    {initial(label)}
  </span>
);
