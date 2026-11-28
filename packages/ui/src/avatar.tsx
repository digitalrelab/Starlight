import type { IconSvgElement } from "@hugeicons/react";
import { cn } from "cn";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { AVATAR_ICONS } from "./avatar-icons.ts";
import { Icon } from "./icon.tsx";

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

export const avatarInk = (color: AvatarColor) => `var(--avatar-${color}-ink)`;

const loaded = new Map<string, IconSvgElement>();
const loading = new Set<string>();
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const load = (name: string) => {
  const importIcon = AVATAR_ICONS[name];
  if (!importIcon || loading.has(name)) return;
  loading.add(name);
  importIcon().then(
    ({ default: icon }) => {
      loaded.set(name, icon);
      for (const listener of listeners) listener();
    },
    () => loading.delete(name),
  );
};

interface AvatarIconProps {
  readonly name: string;
  readonly size: number;
  readonly fallback?: ReactNode;
}

export const AvatarIcon = ({ name, size, fallback = null }: AvatarIconProps) => {
  const icon = useSyncExternalStore(subscribe, () => loaded.get(name));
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
  lg: { box: "size-9 text-base", icon: 20, emoji: "text-xl" },
} as const;

export interface AvatarProps {
  readonly seed: string;
  readonly label: string;
  readonly symbol?: AvatarSymbol | null;
  readonly color?: AvatarColor | null;
  readonly size?: keyof typeof sizes | undefined;
}

export const Avatar = ({ seed, label, symbol = null, color = null, size = "sm" }: AvatarProps) => (
  <span
    aria-hidden
    style={{ color: avatarInk(color ?? autoColor(seed)) }}
    className={cn(
      "inline-flex shrink-0 items-center justify-center squircle leading-none font-semibold select-none",
      "bg-[color-mix(in_oklab,currentColor_14%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,currentColor_24%,transparent)]",
      sizes[size].box,
    )}
  >
    {symbol?._tag === "Emoji" ? (
      <span className={sizes[size].emoji}>{symbol.emoji}</span>
    ) : symbol?._tag === "Icon" ? (
      <AvatarIcon name={symbol.name} size={sizes[size].icon} fallback={initial(label)} />
    ) : (
      initial(label)
    )}
  </span>
);
