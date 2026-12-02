import { Icon, type IconProps } from "@starlight/icons";
import { AVATAR_ICONS } from "@starlight/icons/avatar";
import { createStore, useStore } from "@starlight/store";
import { cn } from "cn";
import { type ReactNode, useEffect, useState } from "react";

export const AVATAR_COLORS = [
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

export type AvatarColor = (typeof AVATAR_COLORS)[number];

export type AvatarSymbol =
  | { readonly _tag: "Emoji"; readonly emoji: string }
  | { readonly _tag: "Icon"; readonly name: string };

export const AVATAR_ICON_NAMES = Object.keys(AVATAR_ICONS);

export const avatarFill = (color: AvatarColor) => `var(--avatar-${color})`;

const avatarInk = (color: AvatarColor) => `var(--avatar-${color}-ink)`;

const icons = createStore<ReadonlyMap<string, IconProps["icon"]>>(new Map());
const loading = new Set<string>();

const load = (name: string) => {
  const importIcon = AVATAR_ICONS[name];
  if (!importIcon || loading.has(name)) return;
  loading.add(name);
  importIcon().then(
    ({ default: icon }) => icons.set(new Map(icons.get()).set(name, icon)),
    () => loading.delete(name),
  );
};

interface AvatarIconProps {
  readonly name: string;
  readonly size: number;
  readonly fallback?: ReactNode;
}

export const AvatarIcon = ({ name, size, fallback = null }: AvatarIconProps) => {
  const icon = useStore(icons, (loaded) => loaded.get(name));
  useEffect(() => {
    if (!icon) load(name);
  }, [name, icon]);
  if (!Object.hasOwn(AVATAR_ICONS, name)) return fallback;
  return icon ? <Icon icon={icon} size={size} /> : null;
};

const hash = (seed: string) => {
  let h = 0x811c9dc5;
  for (let index = 0; index < seed.length; index += 1) h = Math.imul(h ^ seed.charCodeAt(index), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

const autoColor = (seed: string) => AVATAR_COLORS[hash(seed) % AVATAR_COLORS.length] ?? AVATAR_COLORS[0];

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

const initial = (label: string) =>
  (
    label.match(/[\p{L}\p{N}]/u)?.[0] ?? graphemes.segment(label.trim()).containing(0)?.segment
  )?.toUpperCase();

const sizes = {
  sm: { box: "size-4 text-xs", icon: 12, emoji: "text-xs" },
  md: { box: "size-6 text-sm", icon: 14, emoji: "text-base" },
  lg: { box: "size-9 text-base", icon: 20, emoji: "text-xl" },
} as const;

export interface AvatarProps {
  readonly seed: string;
  readonly label: string;
  readonly image?: string | null;
  readonly symbol?: AvatarSymbol | null;
  readonly color?: AvatarColor | null;
  readonly size?: keyof typeof sizes | undefined;
}

export const Avatar = ({
  seed,
  label,
  image = null,
  symbol = null,
  color = null,
  size = "sm",
}: AvatarProps) => {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  return (
    <span
      aria-hidden
      style={{ color: avatarInk(color ?? autoColor(seed)) }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden squircle leading-none font-semibold select-none",
        "bg-[color-mix(in_oklab,currentColor_14%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,currentColor_24%,transparent)]",
        sizes[size].box,
      )}
    >
      {image !== null && image !== failedImage ? (
        <img src={image} alt="" className="size-full object-cover" onError={() => setFailedImage(image)} />
      ) : symbol?._tag === "Emoji" ? (
        <span className={sizes[size].emoji}>{symbol.emoji}</span>
      ) : symbol?._tag === "Icon" ? (
        <AvatarIcon name={symbol.name} size={sizes[size].icon} fallback={initial(label)} />
      ) : (
        initial(label)
      )}
    </span>
  );
};
